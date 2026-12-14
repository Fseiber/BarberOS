# Vercel Services — evaluación de BarberOS

Revisión: 14 de diciembre de 2026. Resultado: compatible técnicamente, pero la
migración requiere cambios de runtime y seguridad adicionales al enrutamiento.
Para publicar con el menor cambio posible recomiendo Frontend en Vercel y Backend
en Render con una instancia. No se activó Services ni se creó `vercel.json`.

## Qué permite la documentación actual

Services está en Beta en todos los planes. El formato vigente es `services`, con
`root` por carpeta y rewrites de nivel raíz cuyo destino es `{ "service": "..." }`.
`experimentalServices` es el modelo anterior. Express y Next.js están soportados.
Express exporta la app desde `src/app.ts`, como ya hace BarberOS.

El path original llega a Express: `/api/auth/login` sigue siendo `/api/auth/login`.
Los prefijos existentes no necesitan cambiar. Las carpetas y package-lock separados
son compatibles: cada servicio se construye por separado; no hace falta fusionar
el código ni introducir workspaces para definirlos.

Fuentes actuales: [Services](https://vercel.com/docs/services),
[configuración](https://vercel.com/docs/services/config-reference),
[routing](https://vercel.com/docs/services/routing),
[Express](https://vercel.com/docs/frameworks/backend/express).

## Limitación decisiva para el despliegue mínimo

`Backend/src/shared/middleware/loginRateLimit.middleware.ts`,
`Backend/src/shared/middleware/appointmentRateLimit.middleware.ts` y el límite de
registro en `Backend/src/modules/auth/auth.routes.ts` usan el MemoryStore por defecto.
Los contadores de intentos por IP/cuenta y acceso a reservas viven en cada proceso.

Express en Vercel se ejecuta como una Function con escalado automático. Las instancias
no comparten ese estado. Mantener el mismo código puede multiplicar los intentos
permitidos entre instancias y perder contadores cuando se reciclan. Fluid compute
permite reutilizar una instancia, pero no la convierte en un único servidor permanente.
Resolverlo requiere un store compartido para todos los limitadores o una protección
equivalente que también cubra la política por cuenta y clave de recuperación.
No alcanza con agregar un JSON de rutas o un límite genérico por IP en el Firewall.

[Express en Functions](https://vercel.com/docs/frameworks/backend/express),
[MemoryStore y stores compartidos](https://github.com/express-rate-limit/express-rate-limit/blob/main/docs/reference/stores.mdx).

Dos proyectos **ambos en Vercel** mantienen este problema. La alternativa con menos
cambios es Vercel para Next y un proceso Express en Render. Una sola instancia mantiene
la política actual por proceso; sus contadores igualmente se reinician al reiniciar
el servicio. Escalar Render también exige un store compartido.

## Otros ajustes necesarios si se elige Services después

| Área | Estado actual | Cambio previo necesario |
|---|---|---|
| Frontend build/SSR | `next.config.ts` exige `BARBEROS_API_URL` en build y crea un rewrite externo. `src/lib/api.ts` usa esa URL en SSR. | Separar modo Services: la raíz enruta `/api` directamente a Express; SSR usa un binding y su validación diferida al runtime. Mantener rewrite externo solo para desarrollo/dos servicios separados. |
| Comunicación interna | La URL actual es un origen HTTPS público sin path. | Los bindings generan una URL base interna. No asumir su esquema/path ni confundirla con una URL pública. No usar un hostname fijo de producción para Preview. |
| IP y proxies | Producción exige `TRUST_PROXY_CIDRS`, configurada para ingreso controlado. | Adaptar la identidad del cliente a las garantías de Vercel, con pruebas de spoofing; no agregar rangos inventados, `true` ni un número arbitrario de saltos. |
| Prisma | Cliente global con `PrismaPg`; runtime usa `DATABASE_URL`, CLI usa directa. | Mantener Neon pooled con TLS y revisar límite/lifecycle del pool de Functions; considerar `pg.Pool` explícito con `attachDatabasePool`. No desconectar por request. |
| Build backend | `postinstall` genera Prisma; producción exige URL directa para CLI. | Aportar la configuración de generación sin ejecutar migraciones; la migración debe ser un paso separado y autorizado. |

Los [bindings](https://vercel.com/docs/services/bindings) se inyectan en runtime y no
están disponibles durante el build. Por eso declarar un binding con nombre
`BARBEROS_API_URL` no corrige por sí solo la validación actual de `next.config.ts`.
Las llamadas internas no pasan por el Firewall/Deployment Protection públicos ni
reemplazan la autorización de Express.

Para Prisma, [la guía de Vercel](https://vercel.com/kb/guide/connection-pooling-with-functions)
y [Prisma con adapters](https://www.prisma.io/docs/orm/v7/prisma-client/deployment/serverless/deploy-to-vercel)
describen el manejo del pool al suspender instancias. Prisma 7 y Neon son compatibles;
no se encontró un motivo para cambiar modelos o migraciones. La gestión del pool es
una adaptación de ejecución, no una incompatibilidad del esquema.

## Cookies, CSRF y variables

El mismo dominio facilita las cookies: se pueden conservar `__Host-barberos-session`,
HttpOnly, Secure, SameSite=Lax, Path=/ y ausencia de Domain. No debe devolverse JWT en
JSON ni habilitar almacenamiento del token en JavaScript.

`AUTH_ALLOWED_ORIGINS` debe contener el origen HTTPS exacto que visita el navegador.
La cabecera `X-BarberOS-CSRF: 1` y el rechazo de orígenes ajenos deben conservarse.
Cada Preview que necesite login requiere su origen exacto autorizado o una política
de previews específica y probada; no habilitar `*.vercel.app` indiscriminadamente.
Las llamadas SSR actuales son consultas públicas; un binding no autoriza escrituras
autenticadas ni permite quitar las defensas CSRF del backend.

En Services harían falta las variables actuales de PostgreSQL, JWT, CSRF y la política
de IP adaptada, más las del store compartido elegido. Esas variables deben permanecer
en servidor, sin prefijo `NEXT_PUBLIC_`. No se agregaron secretos ni se consultaron
archivos .env reales. No se puede presentar el despliegue como totalmente operativo
sin resolver el store y validar el ingreso real de la plataforma.

## Configuración orientativa, NO activada

Este es el esquema de routing que admite Vercel, pendiente de las adaptaciones
anteriores. No copiarlo como una configuración lista para publicar el estado actual.
El archivo iría en la raíz del repositorio, con Root Directory `.` y Framework Services.

```json
{
  "services": {
    "frontend": {
      "root": "Frontend",
      "framework": "nextjs",
      "installCommand": "npm ci",
      "buildCommand": "npm run build",
      "bindings": [
        { "type": "service", "service": "backend", "format": "url", "env": "BARBEROS_API_URL" }
      ]
    },
    "backend": {
      "root": "Backend",
      "framework": "express",
      "entrypoint": "src/app.ts",
      "installCommand": "npm ci --include=dev",
      "buildCommand": "npm run build"
    }
  },
  "rewrites": [
    { "source": "/api", "destination": { "service": "backend" } },
    { "source": "/api/(.*)", "destination": { "service": "backend" } },
    { "source": "/(.*)", "destination": { "service": "frontend" } }
  ]
}
```

El selector Services y la configuración dependen de la cuenta/plataforma y no se
verificaron en un proyecto cloud. No se ejecutó Vercel CLI, ni build de plataforma,
`vercel dev`, login, link o deploy. Los builds locales no certifican el empaquetado
final de Functions, las dependencias nativas Argon2 ni el wiring real de Services.

## Pasos concretos recomendados para publicar con la preparación actual

1. Disponer de una base Neon nueva, con URLs pooled/runtime y directa/CLI con TLS.
   Si no tiene el esquema, aplicar las migraciones como tarea separada, solo con
   autorización de escritura. Sin ese paso el health con base no estará operativo.
   Esta revisión no ejecutó ese comando ni autoriza usar la base local `barberos`.
2. Crear el servicio Render desde `Backend`, Node 24.x, una instancia. Build:
   `npm ci --include=dev && npm run build`; start: `npm start`; health: `/api/health`.
3. Configurar `NODE_ENV=production`, `DATABASE_URL` pooled con TLS,
   `DIRECT_DATABASE_URL` para la generación/CLI, `JWT_SECRET` aleatorio en base64,
   issuer/audience si se personalizan, `AUTH_ALLOWED_ORIGINS` con el dominio frontend
   exacto y `TRUST_PROXY_CIDRS` con ingreso verificado. No usar CIDR de los mocks.
4. Crear el proyecto Vercel desde `Frontend`, preset Next.js, Node 24.x,
   `npm ci` y `npm run build`. Configurar `BARBEROS_API_URL` con el origen HTTPS
   de Render, sin `/api`. No colocar secretos JWT/Neon en este proyecto.
5. Confirmar origen frontend en backend, publicar y verificar login/logout, cookie,
   CSRF, permisos y separación de clientes por IP en acceso directo y mediante Next.
   La verificación de los proxies reales sigue siendo necesaria con ambas opciones.

Estos pasos se documentan para el usuario; no se ejecutaron. Los detalles y variables
de la alternativa existente están en [production-deploy.md](production-deploy.md).

## Cambios y validación de esta revisión

Único archivo creado: este informe. No se modificaron fuentes, manifiestos,
configuración activa, modelos Prisma ni migraciones. Se preservan Frontend/ y Backend/.
Se guardó una copia de los archivos de configuración revisados antes de crear el informe.
No se instalaron dependencias. No hubo operaciones Git, conexiones a PostgreSQL,
migraciones, seeds, recursos cloud ni deploy.

La comprobación local de typecheck/build se ejecuta con la configuración actual de dos
servicios y una URL HTTPS ficticia para el frontend; no valida Services como desplegado.


Resultados: typecheck y build aprobados en ambos proyectos, lint frontend aprobado;
29 pruebas de producción/proxy y 10 de autenticación aprobadas con mocks.
No se ejecutó validación de plataforma Vercel ni se afirmó un despliegue exitoso.
Respaldo: `C:/Users/Seiber/AppData/Local/Temp/BarberOS-services-review-20261214-150558`.
Los archivos de configuración respaldados se comprobaron intactos al finalizar.
