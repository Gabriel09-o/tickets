const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (request.method !== "POST") return json({ error: "Usa POST" }, 405);

    try {
      if (url.pathname === "/notify") return await notify(request, env);
      if (url.pathname === "/agent") return await agent(request, env);
      return json({ error: "Ruta no encontrada" }, 404);
    } catch (e) {
      return json({ error: e.message }, 500);
    }
  },
};

// ---------- Notificaciones (SendGrid) ----------
async function notify(request, env) {
  if (request.headers.get("Authorization") !== `Bearer ${env.WORKER_TOKEN}`) {
    return json({ error: "No autorizado" }, 401);
  }
  const { to, subject, text } = await request.json();
  const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SENDGRID_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: env.FROM_EMAIL },
      subject,
      content: [{ type: "text/plain", value: text }],
    }),
  });
  if (!res.ok) return json({ error: await res.text() }, 502);
  return json({ ok: true });
}

// ---------- Agente de IA (2 herramientas) ----------
const TOOLS = [
  {
    name: "list_tickets",
    description: "Lista los tickets. Se puede filtrar por estado.",
    input_schema: {
      type: "object",
      properties: { status: { type: "string", enum: ["OPEN", "IN_PROGRESS", "CLOSED"] } },
    },
  },
  {
    name: "get_ticket",
    description: "Obtiene el detalle de un ticket por su id.",
    input_schema: {
      type: "object",
      properties: { id: { type: "number" } },
      required: ["id"],
    },
  },
];

async function callTool(name, input, env) {
  let path;
  if (name === "list_tickets") path = input.status ? `/api/tickets?status=${input.status}` : "/api/tickets";
  else if (name === "get_ticket") path = `/api/tickets/${input.id}`;
  else return "Herramienta desconocida";
  const res = await fetch(env.BACKEND_URL + path);
  return await res.text();
}

async function agent(request, env) {
  const { question } = await request.json();
  const messages = [{ role: "user", content: question }];

  for (let i = 0; i < 5; i++) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: env.MODEL,
        max_tokens: 1024,
        system: "Eres un asistente de soporte. Responde en español, breve, usando las herramientas para leer los tickets.",
        tools: TOOLS,
        messages,
      }),
    });
    const data = await res.json();
    if (data.type === "error") return json({ error: data.error.message }, 502);

    messages.push({ role: "assistant", content: data.content });
    if (data.stop_reason !== "tool_use") {
      const answer = data.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
      return json({ answer });
    }

    const results = [];
    for (const block of data.content.filter((b) => b.type === "tool_use")) {
      results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: await callTool(block.name, block.input, env),
      });
    }
    messages.push({ role: "user", content: results });
  }
  return json({ answer: "No pude completar la consulta." });
}
