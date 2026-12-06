# Plan técnico
- Backend: Spring Boot 3 (Java 17) + JPA + MySQL. API REST /api/tickets.
- Notificaciones: backend -> POST {WORKER_URL}/notify (token Bearer) -> Cloudflare Worker -> SendGrid.
- Agente: Cloudflare Worker, ruta POST /agent. Usa la API de Anthropic con 2 tools
  (list_tickets, get_ticket) que llaman GET al backend.
- Frontend: Angular (standalone, un solo componente) desplegado en Vercel.
- Despliegue: Railway CLI (MySQL + backend con Dockerfile), Wrangler (Worker), Vercel CLI (frontend).

## Variables
Backend: MYSQLHOST, MYSQLPORT, MYSQLDATABASE, MYSQLUSER, MYSQLPASSWORD, WORKER_URL, WORKER_TOKEN
Worker: SENDGRID_API_KEY, FROM_EMAIL, WORKER_TOKEN, ANTHROPIC_API_KEY, BACKEND_URL
