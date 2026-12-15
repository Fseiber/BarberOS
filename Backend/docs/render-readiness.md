# Backend listo para configuración Render — revisión final

La configuración actual admite `TRUST_PROXY_MODE=socket` explícito para Render sin
CIDR de ingreso verificados. Conserva cuotas compartidas por peer, cookies y CSRF.
El resto de este informe conserva las comprobaciones históricas de preparación local.
No se hizo deploy, conexión de base, migración, seed ni operación Git de escritura.

## Verificación realizada

- HEAD local coincide con la punta actual de main en GitHub, consultada con ls-remote sin fetch.
- Hay cambios locales sin publicar y no hay archivos en staging. Las listas siguientes
  incluyen cambios rastreados y archivos nuevos; no alcanza con publicar solo package.json.
- `npm run build` aprobado. El lock coincide con dependencies y devDependencies.
- `npm start` ejecutado con aplicación simulada y variables ficticias: respeta PORT=43217,
  NODE_ENV=production y escucha en 0.0.0.0. No se construyó una conexión de base real.
- Se compararon todos los archivos rastreados y nuevos no ignorados con las credenciales
  conocidas de Neon, las cinco cuentas demo y los secretos locales, solo en memoria:
  cero coincidencias. No hay .env reales, dist ni node_modules entre los archivos publicables.
- No se modificó código en esta revisión; solo se creó este informe.
- El empaquetado/instalación Linux de Render todavía no se ejecutó; el build comprobado es local.

## Configuración exacta del servicio

Root Directory: `Backend`.
Runtime: Node.
Build Command: `npm ci --include=dev && npm run build`.
Start Command: `npm start`.
Health Check Path: `/api/health`.
Instancias: una inicialmente; los rate limits actuales mantienen contadores por proceso.
Pre-deploy Command: dejar vacío. Neon ya está migrada y cargada.

## Variables para Render

| Variable | Configuración |
|---|---|
| NODE_ENV | production |
| NODE_VERSION | 24.24.0, versión Node 24 fijada según documentación actual de Render |
| DATABASE_URL | Secreto: conexión Neon pooled con TLS del archivo privado externo |
| DIRECT_DATABASE_URL | Secreto: conexión directa Neon con TLS; necesaria durante postinstall/Prisma CLI |
| JWT_SECRET | Secreto propio de producción: 32–64 bytes aleatorios codificados en base64 canónico; no reutilizar credenciales de usuarios |
| AUTH_ALLOWED_ORIGINS | Origen HTTPS exacto de Vercel o dominio propio, sin barra final; separar varios orígenes explícitos por coma |
| TRUST_PROXY_MODE | `socket` explícito para esta demo; `cidr` conserva la configuración anterior y es el default |
| TRUST_PROXY_CIDRS | Omitido/vacío en socket; en cidr, IPs/CIDR reales y verificadas del ingreso confiable |
| JWT_ISSUER | Opcional; valor predeterminado barberos-api |
| JWT_AUDIENCE | Opcional; valor predeterminado barberos-admin |
| PORT | Lo suministra Render automáticamente; no es necesario fijarlo manualmente |

Las URLs de base se obtienen de `%LOCALAPPDATA%\BarberOS\local-secrets\neon.env`.
No adjuntar ese archivo a GitHub, al proyecto Render ni al repositorio: cargar solo las
variables en el entorno del servicio. No publicar neon-demo-credentials.json.
No se creó ni imprimió un JWT_SECRET de producción durante esta revisión.

La URL directa se necesita en el build porque postinstall ejecuta prisma generate y
prisma.config.ts exige DIRECT_DATABASE_URL cuando NODE_ENV=production. El servidor
consulta mediante DATABASE_URL. `--include=dev` garantiza Prisma/TypeScript en build.

## Cookies, CSRF y bloqueo pendiente de proxies

No hacen falta variables COOKIE_DOMAIN, COOKIE_SECRET, CSRF_SECRET ni CORS_ORIGIN:
no existen en el esquema de configuración actual.
La cookie se configura automáticamente HttpOnly, Secure, SameSite=Lax, Path=/ y sin Domain
cuando NODE_ENV=production. Se conserva la defensa de origen exacto y X-BarberOS-CSRF: 1.
El frontend debe mantener /api bajo el proxy de Next y configurar BARBEROS_API_URL al origen
HTTPS de Render, sin /api. No hace falta habilitar CORS cross-origin para ese diseño.

AUTH_ALLOWED_ORIGINS sigue siendo obligatorio en producción. TRUST_PROXY_CIDRS solo
es obligatorio en el modo cidr. En socket debe omitirse o estar vacío: Express usa
trust proxy=false y el helper de cuotas usa la IP del socket sin leer headers de IP.
Varios navegadores pueden compartir el mismo cupo y recibir 429 por tráfico de otros.
En esta demo usar `AUTH_ALLOWED_ORIGINS=https://barberos-web-alpha.vercel.app` y
`TRUST_PROXY_MODE=socket`, conservando Neon y JWT privados. No se ejecuta ningún deploy
como parte de la corrección local; los límites mantienen sus valores y las escrituras
de las pruebas se simulan en memoria.
No hay CIDR universal preconfigurado para Render. No usar true, *, un número arbitrario de
saltos ni rangos compartidos de Vercel sin una garantía de saneamiento de cabeceras.
Verificar IP resuelta y separación de clientes por acceso directo/Next antes de habilitar
el modo cidr: una IP de egreso compartida puede agrupar usuarios en el mismo límite.
No se debilitó esta validación para ocultar el pendiente.

## Scripts automáticos

- Instalación: postinstall = prisma generate. Solo genera el cliente, no aplica DDL ni carga filas.
- Build: compila src y hace typecheck de scripts/prisma.config.ts. No los ejecuta.
- Inicio: node dist/server.js. Sin prestart/poststart; no ejecuta migrate ni seed.
- Migraciones/seed requieren sus comandos explícitos. No configurarlos en build/start/pre-deploy.

## Qué publicar

Publicar el Backend completo permitido por .gitignore: src, scripts, prisma (schema y las
cuatro migraciones existentes), package.json, package-lock.json, prisma.config.ts,
tsconfig.json, tsconfig.scripts.json, .gitignore, .env.example saneado, tests y docs.
No publicar .env reales, credenciales externas, node_modules, dist ni src/generated/prisma;
el cliente se regenera en postinstall y dist se genera durante el build.

Los cambios frontend de cookies/sesión deben publicarse antes de usar el login online:
el frontend viejo que espera accessToken/sessionStorage no es compatible con el contrato
nuevo de cookie httpOnly. Render con raíz Backend no construye Frontend.

Cambios backend pendientes en esta revisión:

- `Backend/.env.example`
- `Backend/docs/auth-and-security.md`
- `Backend/docs/demo-seed.md`
- `Backend/docs/fase8-1.md`
- `Backend/docs/neon-initial-data.md`
- `Backend/docs/neon-setup.md`
- `Backend/docs/production-deploy.md`
- `Backend/docs/render-readiness.md`
- `Backend/docs/vercel-services-assessment.md`
- `Backend/package-lock.json`
- `Backend/package.json`
- `Backend/prisma.config.ts`
- `Backend/scripts/admin-password.ts`
- `Backend/scripts/demo-seed.ts`
- `Backend/scripts/neon-config.ts`
- `Backend/scripts/neon-demo-authorization.ts`
- `Backend/scripts/neon-initial-data.ts`
- `Backend/scripts/neon.ts`
- `Backend/scripts/seed-demo.ts`
- `Backend/scripts/seed-neon-initial.ts`
- `Backend/src/app.ts`
- `Backend/src/config/env.schema.ts`
- `Backend/src/config/env.ts`
- `Backend/src/config/production.ts`
- `Backend/src/modules/auth/admin-bootstrap.service.ts`
- `Backend/src/modules/auth/auth.controller.ts`
- `Backend/src/modules/auth/auth.cookies.ts`
- `Backend/src/modules/auth/auth.routes.ts`
- `Backend/src/modules/auth/auth.schemas.ts`
- `Backend/src/modules/auth/auth.service.ts`
- `Backend/src/modules/auth/auth.tokens.ts`
- `Backend/src/modules/auth/passwords.ts`
- `Backend/src/modules/users/users.schemas.ts`
- `Backend/src/modules/users/users.service.ts`
- `Backend/src/server.ts`
- `Backend/src/shared/middleware/auth.middleware.ts`
- `Backend/src/shared/middleware/csrf.middleware.ts`
- `Backend/tests/admin-password.test.cjs`
- `Backend/tests/appointments-combo.test.cjs`
- `Backend/tests/appointments.integration.test.cjs`
- `Backend/tests/auth-cookie.test.cjs`
- `Backend/tests/auth.integration.test.cjs`
- `Backend/tests/barbers-schedules.integration.test.cjs`
- `Backend/tests/helpers/auth-fixtures.cjs`
- `Backend/tests/helpers/auth-memory.cjs`
- `Backend/tests/neon-config.test.cjs`
- `Backend/tests/neon-initial-data.test.cjs`
- `Backend/tests/production.test.cjs`
- `Backend/tests/seed-demo.test.cjs`
- `Backend/tests/services-estado.test.cjs`
- `Backend/tests/services.integration.test.cjs`
- `Backend/tsconfig.scripts.json`

Cambios frontend pendientes para la publicación posterior coordinada:

- `Frontend/.env.example`
- `Frontend/config/`
- `Frontend/next.config.ts`
- `Frontend/src/app/cuenta/`
- `Frontend/src/app/panel/login/page.tsx`
- `Frontend/src/app/registro/`
- `Frontend/src/components/layout/Navbar.tsx`
- `Frontend/src/components/panel/CuentaCliente.tsx`
- `Frontend/src/components/panel/FormularioLogin.tsx`
- `Frontend/src/components/panel/FormularioRegistro.tsx`
- `Frontend/src/components/panel/ProveedorSesion.tsx`
- `Frontend/src/lib/api.ts`
- `Frontend/src/lib/sesion.ts`
- `Frontend/src/types/api.ts`
- `Frontend/tests/auth-sesion.test.ts`
- `Frontend/tests/barberos-horarios.test.ts`
- `Frontend/tests/production.test.ts`
- `Frontend/tests/servicios-panel.test.ts`
- `Frontend/tests/turno-manual.test.ts`

## Fuentes actuales

[Render Web Services](https://render.com/docs/web-services),
[Node en Render](https://render.com/docs/node-version),
[etapas de deploy](https://render.com/docs/deploys).
