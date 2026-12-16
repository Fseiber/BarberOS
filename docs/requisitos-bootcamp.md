# Requisitos del Bootcamp 5.0

Revisión: 15/12/2026. Estados referidos a evidencia inspeccionada, no a una calificación docente.

## Fuente y alcance

Se revisaron visualmente las tres páginas de `Tarea · Alumno · Academy by Devlights.pdf`, exportación de Academy del 12/12/2026 disponible en el Escritorio. SHA-256: `3D5DF58F378968FF4CDC5C476CE7180E722F232ABFD9A4124ECF90D62E1300A7`.

La página 1 establece tecnologías, deploy obligatorio y entregables. La página 2 remite al adjunto **Proyecto final integrador - Tu app fullstack.pdf**, con requisitos mínimos, extras y rúbrica. Ese adjunto no está incluido ni se localizó entre los PDF del Escritorio, Descargas o el repositorio. Esta matriz no reemplaza su revisión: no se presuponen exigencias sobre cantidad de entidades, CRUD o cobertura.

## Consigna oficial disponible

| Requisito | Estado | Evidencia y alcance |
|---|---|---|
| Aplicación full stack conectada a backend autenticado | Cumplido | `Frontend/src/lib/api.ts`, `Frontend/next.config.ts`, `Backend/src/app.ts`; flujo HTTPS `/api` probado |
| Next.js o React, TypeScript y Tailwind | Cumplido | `Frontend/package.json`, `Frontend/tsconfig.json`, `Frontend/src/app/globals.css` |
| Backend Node + Express, opción de la carrera Node | Cumplido | `Backend/package.json`, `Backend/src/app.ts` y módulos backend |
| Temática libre | Cumplido | Gestión de barbería, servicios, horarios y reservas |
| Aplicación publicada y funcionando | Cumplido | Frontend Vercel y health Render HTTP 200; pruebas funcionales en el informe. Verificación puntual, no garantía de disponibilidad continua |
| URL del repositorio GitHub | Cumplido | `https://github.com/Fseiber/BarberOS`, público y HTTP 200 |
| README de instalación, variables y ejecución | Parcial | `README.md` actualizado localmente; falta publicación manual por el propietario |
| URL de app desplegada | Cumplido | `https://barberos-web-alpha.vercel.app` |
| Equipo de hasta cinco integrantes | Pendiente | No se verificó composición ni registro oficial; no se infiere de la cuenta GitHub |
| Proyecto cargado en Crew Control | Pendiente | No se accedió ni se verificó su registro |
| Tarea Academy completa con entregables | Pendiente | La exportación del 12/12 mostraba sin entregar; no demuestra el estado actual |
| Cumplimiento del plazo | Pendiente | Entrega efectiva y comprobante antes del jueves 17/12, 23:59 de Argentina |
| Mínimos y rúbrica del adjunto | Pendiente | Falta obtener y revisar el PDF adjunto completo |

La consigna distingue límite para poder exponer (lunes 14/12), entrega para aprobar (jueves 17/12) y presentación de proyectos elegidos (viernes 18/12). Al 15/12 el primer plazo ya pasó: confirmar participación con el docente. La exportación indica aprobación con 60/100 y que no exponer no impide aprobar; eso no equivale a una evaluación de BarberOS.

## Autenticación solicitada durante el desarrollo

Se compara con los requisitos expresados para BarberOS. Su obligatoriedad exacta en la rúbrica adjunta todavía debe confirmarse.

| Requisito | Estado | Evidencia |
|---|---|---|
| Bcrypt para contraseñas nuevas | Cumplido | `Backend/src/modules/auth/passwords.ts`; compatibilidad Argon2id |
| JWT en cookie HttpOnly/Secure | Cumplido | `auth.tokens.ts`, `auth.cookies.ts` dentro del módulo auth; atributos comprobados por HTTPS |
| Login, registro y logout | Cumplido | `Backend/src/modules/auth/auth.routes.ts`; páginas registro, cuenta y panel/login; servidor impone CLIENT |
| Roles y permisos | Cumplido | `Backend/src/shared/middleware/requireRole.middleware.ts`; pruebas 401/403 y CLIENT sin acceso ADMIN |
| Protección CSRF | Cumplido | `Backend/src/shared/middleware/csrf.middleware.ts`; origen o cabecera inválidos rechazados |
| Persistencia y consistencia de reservas | Cumplido | `Backend/prisma/schema.prisma`, cuatro migraciones, snapshots, idempotencia y exclusión de solapamientos |

## Antes de entregar

1. Obtener el adjunto y completar esta matriz contra sus mínimos y rúbrica.
2. Confirmar integrantes y situación de exposición con el docente.
3. Publicar manualmente la documentación; no se ejecutó Git en esta tarea.
4. Registrar el proyecto en Crew Control y enviar las URLs en Academy; guardar comprobante.
5. Proveer acceso ADMIN/BARBER de evaluación por un canal privado si se requiere. Nunca publicar contraseñas.

Las 24 reservas de demostración propuestas no se consideran cargadas ni requisito oficial confirmado. Consultar [resultados y limitaciones](pruebas-produccion.md).
