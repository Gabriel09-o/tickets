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
      return json({ error: `${e.name}: ${e.message}` }, 500);
    }
  },
};

// ---------- Notificaciones (SendGrid) ----------
async function notify(request, env) {
  const sent = (request.headers.get("Authorization") || "").trim();
  if (sent !== `Bearer ${(env.WORKER_TOKEN || "").trim()}`) {
    return json({ error: "No autorizado" }, 401);
  }
  const { to, subject, text } = await request.json();
  const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${(env.SENDGRID_API_KEY || "").trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: (env.FROM_EMAIL || "").trim() },
      subject,
      content: [{ type: "text/plain", value: text }],
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    return json({ error: `SendGrid respondio ${res.status}: ${detail.slice(0, 400)} (largo key=${(env.SENDGRID_API_KEY || "").trim().length}, from=${(env.FROM_EMAIL || "").trim()})` }, 502);
  }
  return json({ ok: true });
}

// ---------- Agente de IA con Gemini (2 herramientas) ----------
const FUNCTIONS = [
  {
    name: "list_tickets",
    description: "Lista los tickets. Se puede filtrar por estado.",
    parameters: {
      type: "object",
      properties: { status: { type: "string", enum: ["OPEN", "IN_PROGRESS", "CLOSED"] } },
    },
  },
  {
    name: "get_ticket",
    description: "Obtiene el detalle de un ticket por su id.",
    parameters: {
      type: "object",
      properties: { id: { type: "integer" } },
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
  const contents = [{ role: "user", parts: [{ text: question }] }];

  for (let i = 0; i < 5; i++) {
    const model = (env.MODEL || "gemini-3.5-flash-lite").trim();
    const apiKey = (env.GEMINI_API_KEY || "").trim();
    if (!apiKey) return json({ error: "Falta el secreto GEMINI_API_KEY en el Worker" }, 500);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: "Eres un asistente de soporte. Responde en español, breve, usando las herramientas para leer los tickets." }],
          },
          tools: [{ functionDeclarations: FUNCTIONS }],
          contents,
        }),
      }
    );
    const raw = await res.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return json({ error: `Gemini respondió ${res.status}: ${raw.slice(0, 300)} (modelo=${model}, largo key=${apiKey.length})` }, 502);
    }
    if (data.error) return json({ error: data.error.message }, 502);

    const content = data.candidates?.[0]?.content;
    if (!content) return json({ error: "El modelo no devolvió respuesta" }, 502);
    contents.push(content);

    const calls = (content.parts || []).filter((p) => p.functionCall);
    if (calls.length === 0) {
      const answer = (content.parts || []).map((p) => p.text || "").join("\n");
      return json({ answer });
    }

    const responses = [];
    for (const p of calls) {
      const result = await callTool(p.functionCall.name, p.functionCall.args || {}, env);
      responses.push({ functionResponse: { name: p.functionCall.name, response: { result } } });
    }
    contents.push({ role: "user", parts: responses });
  }
  return json({ answer: "No pude completar la consulta." });
}
