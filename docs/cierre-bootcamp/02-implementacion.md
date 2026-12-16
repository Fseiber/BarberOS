# Fase 2 — Implementación local de cierre

Fecha: 16/12/2026. Base funcional publicada: d05270c. Autorización: resolver P0/P1 técnicos localmente y crear commits, sin push/deploy/escrituras de producción.

## F01 resuelto localmente

El filtro equipoPublico descartaba nombres fuera de Facu/Mati/Gustavo/Gabriel y conservaba solo el primer perfil con cada nombre. Se reemplazó por ordenación estable sobre una copia de los perfiles que entrega la API. Conocidos mantienen su orden preferido; nuevos y renombrados aparecen después, en orden API. Los nombres repetidos con IDs diferentes se conservan. No se modifica el array original ni sus objetos, IDs, servicios o enlaces.

Inicio y Barberos ya no afirman que existen exactamente cuatro profesionales. No se modificó BarberCard: conserva sus cuatro avatares conocidos y el fallback ilustrado `/avatars/barber-1.svg`, que existe. Un profesional renombrado que no coincide con los nombres de presentación usa ese fallback existente.

El backend sigue decidiendo qué perfiles son públicos (activo, cuenta habilitada y rol permitido). No se sustituyen sus filtros por permisos de frontend. La página /reservar, APIs, horarios, servicios y consultas de disponibilidad no cambiaron.

Archivos funcionales: `Frontend/src/config/negocio.ts`, `Frontend/src/app/page.tsx`, `Frontend/src/app/barberos/page.tsx`. Prueba nueva: `Frontend/tests/catalogo-profesionales.test.cjs`.

## Pruebas efectivamente ejecutadas

| Verificación | Resultado |
|---|---|
| Regresiones nuevas antes de corregir | 14 ejecutadas: 8 fallidas reproduciendo F01 y 6 aprobadas |
| Regresiones nuevas tras corregir | 14 aprobadas, cero fallidas/omitidas |
| Suite completa seleccionada frontend | 103 aprobadas: 73 TypeScript existentes + 16 sesión + 14 catálogo |
| HTTP onboarding backend con Prisma simulado | 5 aprobadas, incluyendo alta/vinculación, servicios/semana/disponibilidad y permisos |
| Frontend typecheck | Aprobado |
| Frontend lint | Aprobado, cero warnings |
| Frontend build | Aprobado, 14 rutas generadas; BARBEROS_API_URL verificada solo en el proceso |
| Integridad de módulos fuera de alcance | Diff contra d05270c vacío para Backend, ProveedorSesion, useSesionVerificada y useConsulta |

Los conteos Node incluyen el contenedor backend. No se volvieron a sumar los 154 tests backend de fase 1 como si fueran una nueva ejecución de esta fase. Tampoco se volvió a ejecutar npm audit, ya registrado en fase 1.

Las regresiones nuevas usan las páginas, tarjetas y helper reales con React DOM server. Se simulan carga de API, navegación Next y wrappers Link/Image. Cubren catálogos vacíos, solo nuevos, renombrados, mismo nombre/IDs diferentes, orden, inmutabilidad, avatares, enlaces de reserva, error de API y reintento. No prueban la carga de imágenes en un navegador real ni crean profesionales en producción. Se utiliza el registrador TypeScript existente sin instalar dependencias; no hubo ENOMEM en estas ejecuciones.

Comandos desde Frontend:

```powershell
node --test tests/catalogo-profesionales.test.cjs
node --require ../Backend/tests/helpers/register-typescript.cjs --test tests/*.test.ts tests/sesion-formularios.test.cjs tests/catalogo-profesionales.test.cjs
$env:BARBEROS_API_URL='https://barberos-api-oese.onrender.com'
npm run typecheck
npm run lint
npm run build
```

Backend: `node --require <wrapper-temporal-de-auditoria> --test tests/barber-onboarding.test.cjs`. El wrapper externo, descrito en fase 1, registra TypeScript y bloquea pg.Client/Pool.connect; la prueba usa Prisma en memoria. No se ejecutaron integración PostgreSQL, seeds ni migraciones. Backend no cambió y no se repitió su build en fase 2.

## Revisión de otros P0/P1

- **S01 P0:** sigue pendiente. Procedimiento preparado en `02-procedimiento-S01.md`; sin secretos, scripts ejecutables de escritura ni operación de rotación.
- **PDF oficial/O14:** sigue inaccesible en este entorno. La fase 1 registró 401 sin sesión; no se repitió login ni se inventaron obligaciones.
- **O09–O12:** constancias académicas pendientes de revisión autenticada; no se enviaron entregas.
- **Sesión:** corrección d05270c intacta y sus 16 tests aprobados otra vez. No se reimplementó.
- No hay otro defecto técnico P0/P1 confirmado y resoluble localmente en los informes. F02/P2 (duraciones >480), documentación histórica fuera de esta carpeta, cuotas, paginación y demás mejoras no se implementaron.

## Respaldo y commits

Antes de editar se respaldaron los tres archivos funcionales y los tres informes de fase 1 bajo `%TEMP%/BarberOS-respaldo-F01-20261216-155937/`, fuera del repositorio. Los informes originales se conservaron en un primer commit documental, separado del fix y del seguimiento.

Los hashes exactos de los commits locales se informan al finalizar. El commit documental de fase 2 no puede incluir su propio hash sin cambiarlo: para obtenerlo usar `git log -3 --oneline`. Ninguno de estos commits se publicó. Producción conserva su versión previamente desplegada.

## INSTRUCCIONES DE CONTINUIDAD PARA FASE 3

Leer `02-continuidad-fase-3.md`. No declarar desplegado F01. Obtener autorización explícita antes de cualquier push/deploy o rotación; preservar el estado parcial de la matriz donde faltan fuente oficial o pruebas reales.
