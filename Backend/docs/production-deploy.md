# Producción — preparación local, fase 8.2

No se ejecutó un despliegue, una migración ni un seed. No se conectó a PostgreSQL.
Modelos Prisma, migraciones y lógica de reservas/disponibilidad permanecen intactos.
Los comandos de esta guía se documentan para una ejecución futura autorizada.

## Variables del backend

| Variable | Desarrollo local | Producción / Render |
|---|---|---|
| `NODE_ENV` | `development` por defecto | `production` explícito |
| `PORT` | `3000` por defecto | Respetar el puerto inyectado por Render |
| `DATABASE_URL` | PostgreSQL local existente | URL PostgreSQL runtime, Neon pooled, con `sslmode=require` o verificación más estricta |
| `DIRECT_DATABASE_URL` | Opcional; Prisma CLI usa `DATABASE_URL` si se omite | Obligatoria para Prisma CLI, conexión Neon directa sin `-pooler`, con TLS |
| `JWT_SECRET` | Secreto propio local | 32–64 bytes aleatorios en base64; secreto independiente del local |
| `JWT_ISSUER` | `barberos-api` por defecto | Puede conservarse; debe permanecer estable entre instancias |
| `JWT_AUDIENCE` | `barberos-admin` por defecto | Puede conservarse; debe permanecer estable entre instancias |
| `AUTH_ALLOWED_ORIGINS` | `http://127.0.0.1:3001,http://localhost:3001` | Lista exacta de orígenes HTTPS autorizados de Vercel/dominio propio, separados por coma, sin barra final |
| `TRUST_PROXY_CIDRS` | Vacío: no confiar en cabeceras de proxy | IPs/CIDR explícitas y verificadas de proxies de ingreso, separadas por coma |

El runtime solo consume `DATABASE_URL`; nunca usa la conexión directa como fallback.
Prisma CLI usa `DIRECT_DATABASE_URL` con prioridad; en producción falla si falta o si
la URL Neon contiene `-pooler`. Esta validación también se aplica a `prisma generate`
del postinstall: proveer la variable durante la instalación/build en Render.
No definirla como cadena vacía: omitirla en desarrollo si se desea el fallback.
Si se separan jobs de migración y runtime, limitar las credenciales directas al job/build.
El proceso del servidor no requiere que exista `DIRECT_DATABASE_URL`.

URLs válidas: protocolos `postgres:` o `postgresql:`, host y nombre de base.
En producción se rechaza localhost y falta de TLS; no se desactiva la validación TLS
del driver. Usar las cadenas de conexión proporcionadas por Neon, sin copiar las locales.
Los errores de configuración identifican las variables, sin mostrar sus valores.

## Trust proxy y rate limits

Express solo confía en cada salto si su dirección pertenece a `TRUST_PROXY_CIDRS`.
Recorre la cadena desde el socket hacia la izquierda y se detiene en el primer salto
no confiable. Un cliente directo no confiable no puede elegir su IP con
`X-Forwarded-For`. No se usan `X-Real-IP`, `CF-Connecting-IP` o cabeceras Vercel
como una fuente alternativa de identidad para los límites.

No hay valores Render/Vercel inventados ni cantidad fija de saltos. No se aceptan
`true`, `*`, aliases, números de saltos ni CIDR universales. Las redes permitidas son
IPv4 /8–/32 e IPv6 /16–/128, además de IPs individuales. Configurar las más estrechas
posibles y solo de infraestructura controlada/confiable.

Antes del deploy real, verificar la dirección del socket y la cadena que produce
Render; configurar los rangos de ingreso que realmente usa. Comparar solicitudes
directas a Render y solicitudes a través de Vercel, incluyendo prefijos falsificados.
El último proxy confiable debe sobrescribir/sanear las cabeceras recibidas del cliente.
No copiar ejemplos de IPs de los tests: son redes de documentación/loopback.

Si Vercel aparece como el primer salto no confiable, el límite se agrupa por su egreso,
en vez de distinguir navegadores. Es una limitación conservadora, no una razón para
confiar en todos sus rangos compartidos. Para distinguirlos hay que verificar un egreso
controlado y sus garantías de saneamiento, o diseñar un transporte de IP autenticado.
No ampliar la confianza a redes públicas compartidas sin resolver esa garantía.
La topología real y esta comprobación quedan pendientes porque no se crearon recursos.

Los límites existentes se conservan: login 100 fallos/IP y 10/cuenta cada 15 minutos;
registro 10/IP cada 15 minutos; reservas públicas 60/IP cada 15 minutos;
disponibilidad 120/IP/minuto; acceso privado 120/IP cada 15 minutos. Recuperación:
10 cada 15 minutos por hash de clave de idempotencia válida, o IP si no hay clave.
Todos usan el `req.ip` de Express cuando limitan por IP; IPv6 conserva la agrupación
del middleware. No se alteró la lógica de reservas ni la recuperación idempotente.
Los contadores viven en memoria: iniciar con una instancia. Escalar a varias requiere
un store compartido y revisar la política; reiniciar un proceso reinicia sus contadores.

## Frontend / Vercel y cookies

Root Directory: `Frontend`. Framework Next.js. Node 24.x. Install: `npm ci`.
Build: `npm run build`. No usar el script local `npm start` como configuración de Vercel.
Configurar `BARBEROS_API_URL=https://NOMBRE_BACKEND.onrender.com` antes de build/typegen.
Es una variable de servidor, sin prefijo `NEXT_PUBLIC_`; no colocar secretos JWT ni Neon
en Vercel. Seleccionar los entornos Production/Preview que realmente deban usarla.
Un Preview requiere su origen exacto autorizado en backend; no habilitar comodines.

La misma validación se usa en `next.config.ts` y solicitudes SSR. En producción falla
claramente si falta, si apunta a localhost/HTTP o si contiene credenciales, ruta `/api`,
query o fragmento. Una barra final se normaliza. En `next dev` puede omitirse y se usa
`http://127.0.0.1:3000`. Next establece `NODE_ENV`; no forzarlo a development para construir.
Para typecheck/build local, aportar una URL HTTPS explícita. En la verificación de esta
fase se usó `https://api.example.invalid`, sin tráfico real; no usarla para desplegar.

El navegador llama `/api/*` en su propio origen, que Next reenvía al backend con rewrites.
Se mantiene `credentials=same-origin` y no se habilita CORS cross-origin.
El proxy debe preservar `Cookie`, `Set-Cookie`, `Origin` y `X-BarberOS-CSRF`, métodos,
cuerpos, query y cabeceras de reservas. No habilitar caché para rutas privadas.

Cookie: `__Host-barberos-session`, HttpOnly, Secure, SameSite=Lax, Path=/, sin Domain,
duración 900 segundos. La cookie queda asociada al dominio Vercel que ve el navegador;
no a `.onrender.com`. Localmente usa `barberos-session`, sin Secure.
Su atributo Secure depende del entorno, no de cabeceras manipulables.
CSRF exige origen exacto permitido más `X-BarberOS-CSRF: 1` en login/registro/logout
y escrituras autenticadas; no usa Host/X-Forwarded-Host para decidir confianza.
JWT nunca se devuelve en JSON. Logout limpia la cookie con iguales atributos.
Una copia del JWT previa al logout puede usarse hasta vencer: no hay revocación persistente.

## Render / Neon: comandos futuros, no ejecutados

1. Crear una base Neon nueva y vacía, en región cercana a Render. Obtener URLs pooled
   y directa con TLS. No copiar, resetear ni migrar la base local `barberos`.
2. Render Web Service: Root Directory `Backend`, Node 24.x, variables anteriores,
   build `npm ci --include=dev && npm run build`, start `npm start`,
   health check `/api/health`. Producción escucha en `0.0.0.0:$PORT`.
3. Con el destino Neon comprobado y autorización de escritura, ejecutar desde Backend
   `npm run db:migrate:deploy`. El script es exactamente `prisma migrate deploy`.
   Puede ejecutarse en un job/CI controlado antes de iniciar la API. El pre-deploy
   de Render requiere un plan compatible; no asumir que existe en Free.
   No incluir migraciones en postinstall, build ni arranque automático.
4. Publicar backend después de aplicar las migraciones. Comprobar health y la cadena
   real de proxies/rate limits antes de habilitar tráfico público.
5. Configurar URL Render en Vercel y origen Vercel exacto en Render, y desplegar frontend.
6. Validar cookie HTTPS, login/logout, CSRF y separación de clientes por IP mediante
   acceso directo y proxy. Estas verificaciones cloud quedan pendientes.

El historial SQL sigue siendo el mecanismo de despliegue; no usar `db push`,
`migrate dev` ni `reset` en producción. Prisma CLI y client ya están en 7.10.1.
Neon soporta PostgreSQL y `btree_gist`, requerida por las migraciones existentes;
la aplicación real sobre una base descartable queda pendiente de autorización.
Este documento no autoriza ejecutar seeds ni crear administradores automáticamente.
El seed demo conserva su restricción de base local aislada y rechazo de producción.

## Pruebas locales sin PostgreSQL

- Backend: `npm run test:production`, `npm run test:auth`, `npm run typecheck`, `npm run build`.
- Frontend: `npm run typecheck`, `npm run lint`, `npm run build`, con `BARBEROS_API_URL`
  HTTPS explícita para typegen/build; tests mediante el tsx ya instalado en Backend.
- Tests de configuración no importan la conexión; pruebas de cookies usan Prisma en
  memoria y proxy HTTP simulado. Tests de rate limits invocan solo middleware.
- No ejecutar las suites `*.integration.test.cjs`, migraciones o seeds en esta fase.

Fuentes verificadas: [Express y proxies](https://expressjs.com/en/guide/behind-proxies/),
[Render Web Services](https://render.com/docs/web-services),
[pre-deploy de Render](https://render.com/docs/deploys),
[cabeceras Vercel](https://vercel.com/docs/headers/request-headers),
[rewrites Vercel](https://vercel.com/docs/routing/rewrites),
[Prisma Config](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference),
[Neon y btree_gist](https://neon.com/docs/extensions/btree_gist).

## Resultado de esta fase

Respaldo previo: `C:/Users/Seiber/AppData/Local/Temp/BarberOS-fase8-2-20261214-145356`.
Se copiaron solo fuentes, migraciones y configuración de ejemplo; no .env reales ni secretos.

Pasaron 29 pruebas backend de producción/proxies y 10 de autenticación (Prisma en memoria),
70 pruebas frontend con fetch simulado, typecheck y build de ambos proyectos, y lint frontend
sin warnings. La ejecución de typegen sin BARBEROS_API_URL falló con el mensaje esperado;
con la URL HTTPS ficticia pasó. No hubo instalaciones ni cambios de dependencias.

Archivos modificados respecto del respaldo:

- `Backend/.env.example`
- `Backend/package.json`
- `Backend/prisma.config.ts`
- `Backend/src/app.ts`
- `Backend/src/config/env.ts`
- `Backend/src/server.ts`
- `Backend/tsconfig.scripts.json`
- `Frontend/next.config.ts`
- `Frontend/src/lib/api.ts`

Archivos creados:

- `Backend/src/config/env.schema.ts`
- `Backend/src/config/production.ts`
- `Backend/tests/production.test.cjs`
- `Backend/docs/production-deploy.md`
- `Frontend/config/backend-url.ts`
- `Frontend/tests/production.test.ts`
- `Frontend/.env.example`

No se ejecutaron migraciones, seeds ni suites de integración con escrituras.
No hubo operaciones Git, conexiones a PostgreSQL ni creación de recursos cloud.
La lógica de reservas, cookies y CSRF permanece sin cambios; se validó con mocks.
La fase finaliza aquí, antes del deploy.
