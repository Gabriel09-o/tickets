# Spec: Gestor de Tickets de Soporte

## Problema
Un equipo de soporte necesita registrar tickets, asignarlos y avisar por correo al responsable.

## Requisitos funcionales
- RF1: CRUD de tickets (title, description, status, priority, assigneeEmail).
- RF2: Al crear/actualizar un ticket con assigneeEmail, se envía un correo de notificación.
- RF3: Un agente de IA responde preguntas sobre los tickets leyendo datos del backend.
- RF4: El frontend lista, crea, cambia estado, elimina tickets y tiene un chat con el agente.

## Criterios de aceptación
- CA1: POST /api/tickets devuelve el ticket con id y status OPEN.
- CA2: Con assigneeEmail válido, el Worker envía correo vía SendGrid.
- CA3: Pregunta "¿cuántos tickets abiertos hay?" -> el agente usa la herramienta list_tickets.
- CA4: Pregunta "dame el detalle del ticket 3" -> el agente usa get_ticket.
- CA5: Todo está desplegado por CLI (Railway, Vercel, Wrangler).

## Fuera de alcance
Autenticación de usuarios, adjuntos, paginación.
