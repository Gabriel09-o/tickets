# Gestor de Tickets (SDD: ver /specs)

Estructura: backend/ (Spring Boot) · worker/ (Cloudflare: correos + agente IA) · frontend-src/ (archivos Angular)

## 0. Crear el frontend (una sola vez)
    npm i -g @angular/cli
    ng new frontend --minimal --style=css --ssr=false --routing=false --skip-git
    cp -r frontend-src/src/* frontend/src/

## 1. Base de datos + backend SIN Railway (Render + TiDB Cloud)
1) TiDB Cloud (MySQL compatible, plan gratis): crea un cluster Starter, pulsa Connect y copia host, puerto, usuario y password.
   DB_URL = jdbc:mysql://HOST:4000/test?sslMode=VERIFY_IDENTITY   (usa la base "test" o crea una)
   DB_USER = usuario que te da TiDB (tiene prefijo, ej. abc123.root)
2) Sube el repo a GitHub.
3) Render: New > Blueprint > conecta el repo (lee render.yaml). Pide DB_URL, DB_USER, DB_PASSWORD;
   WORKER_URL y WORKER_TOKEN déjalos vacíos por ahora.
4) Copia la URL https://tickets-backend-XXXX.onrender.com
Nota: el plan free duerme a los 15 min; la primera petición tarda ~1 min. Abre la URL antes de presentar.

### (Alternativa) Railway: ver comandos `railway ...` (requiere plan Hobby)
## 2. Worker en Cloudflare
    cd worker && npm install
    # edita BACKEND_URL en wrangler.toml
    npx wrangler login
    npx wrangler secret put SENDGRID_API_KEY
    npx wrangler secret put FROM_EMAIL       # remitente verificado en SendGrid
    npx wrangler secret put WORKER_TOKEN     # inventa una clave larga
    npx wrangler secret put ANTHROPIC_API_KEY
    npx wrangler deploy                      # imprime la URL del Worker

## 3. Conectar backend con el Worker
En Render > tu servicio > Environment: WORKER_URL = URL del Worker, WORKER_TOKEN = la misma clave. Guarda (redeploya solo).

## 4. Frontend en Vercel
    # edita frontend/src/app/config.ts con las 2 URLs
    cd frontend && npm run build
    npx vercel deploy dist/frontend/browser --prod

## Local
    docker run -d -p 3306:3306 -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=tickets mysql:8
    cd backend && mvn spring-boot:run
