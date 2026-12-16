# Auditoría integral del MVP — 16/12/2026

Seguimiento posterior: [fase 2](02-implementacion.md) corrige F01 solo localmente. Este informe conserva los hallazgos y resultados de fase 1; consultar la matriz actualizada y la continuidad de fase 3 para el estado de resolución, sin inferir publicación.

## Resumen ejecutivo

El MVP compila, sus pruebas seleccionadas pasan y producción responde. No se puede certificar conformidad con **todos** los requisitos oficiales: falta el PDF de mínimos y rúbrica que Academy protege con autenticación. Tampoco se certifica la entrega académica actual a partir de una exportación antigua.

Prioridades: resolver la exposición conocida de credenciales (P0, operación humana/autorizada pendiente), obtener la rúbrica y comprobar la entrega (P1 de evaluación), y corregir la exclusión de profesionales nuevos del catálogo público (P1 del flujo MVP). No se propone ampliar el producto.

Solo se crean estos tres informes. No se cambió código funcional, configuración cloud, modelos, migraciones, datos, ramas o staging. No hubo push ni deploy en esta auditoría. Los builds generan sus salidas habituales.

## Fuentes y niveles de evidencia

- **R:** observado en producción; una lectura no demuestra una escritura.
- **M:** prueba aislada con mocks; puede ejercitar Express/React reales, pero no persistencia ni bloqueo real de PostgreSQL.
- **I:** inspección de código; no equivale a reproducción funcional completa.
- **H:** evidencia de tareas anteriores de esta misma sesión, identificada como tal.
- **P:** pendiente o inaccesible. No significa que la funcionalidad no exista.

Fuente oficial disponible: `C:/Users/Seiber/Desktop/Tarea · Alumno · Academy by Devlights.pdf`, tres páginas renderizadas y leídas en esta auditoría. SHA-256 `3D5DF58F378968FF4CDC5C476CE7180E722F232ABFD9A4124ECF90D62E1300A7`. Es una exportación del 12/12, no una vista actual del aula.

Página 1: Next/React con TypeScript y Tailwind; backend según carrera (Node/Express o Route Handlers para Node); autenticación; deploy funcional; repositorio con README de instalación/configuración/ejecución; URL live; proyecto en Crew Control y tarea completa; hasta cinco integrantes. Entrega para aprobar: **jueves 17/12/2026, 23:59 de Argentina**. Límite para exponer: lunes 14/12. Página 2: presentación de elegidos el 18/12; aprobación desde 60/100; no exponer no impide aprobar. El formulario llama opcional al campo de deploy aunque el listado de entregables sí pide la URL: incluir ambos enlaces por seguridad.

Página 2 remite a **Proyecto final integrador - Tu app fullstack.pdf**. Se buscaron documentos por nombre en repositorio, Escritorio, Descargas, Documentos y adjuntos de Codex; se enumeraron los PDF de Descargas. No se encontró el adjunto. Su enlace oficial devuelve **401** sin autenticación. No se automatizó login ni se inventó su rúbrica. La lista recordada de bcrypt/JWT, rutas protegidas, 404/loading, formularios y estado global se contrasta como referencia, no como transcripción oficial.

## Estado de versiones y producción

| Elemento | Evidencia y estado |
|---|---|
| Local y GitHub main | `d05270cdf1ad6e5e29762ea2ed557c2da380dd6b`; `git ls-remote` actual coincide; árbol limpio antes de crear informes |
| Frontend | Estado público GitHub/Vercel `success` para d05270c; deployment `61BpLwUPq9h4JqeSFVi2EyjNcot8` |
| Production/Current Vercel | H: dashboard verificado Ready/Current en esta sesión, tras el push autorizado anterior; no hubo nuevo despliegue ahora |
| Backend Render | GET health actual 200, `status: OK`, `db: connected`; último commit Live observado previamente: 6a9a206. El health no expone el commit: no se volvió a certificar el hash Live desde dashboard |
| Vercel → Render | GET `/api/health` actual 200, `db: connected` |
| Autenticación anónima | GET frontend `/api/auth/me` actual 401 |
| 404 | GET `/no-existe-auditoria-bootcamp` actual 404 HTML |
| Neon | El health prueba una consulta `SELECT 1`; no prueba por sí solo tablas, conteos, cuatro migraciones o consistencia completa |
| Migraciones y carga inicial | H: previamente aplicadas y datos iniciales verificados. No se consultaron secretos ni se repitieron consultas directas a Neon en esta fase |

Enlaces: [sitio](https://barberos-web-alpha.vercel.app), [health](https://barberos-api-oese.onrender.com/api/health), [commit](https://github.com/Fseiber/BarberOS/commit/d05270cdf1ad6e5e29762ea2ed557c2da380dd6b), [deployment](https://vercel.com/agro-soft/barberos-web/61BpLwUPq9h4JqeSFVi2EyjNcot8).

## Arquitectura e inventario funcional

| Área | Implementación y alcance comprobado |
|---|---|
| Monorepo | Backend y Frontend independientes, con package.json y lockfile propios; no hay instalación npm raíz. Node 24, Express 5, Prisma 7; Next 16/React 19/TypeScript/Tailwind 4 |
| Scripts | Backend start ejecuta dist/server.js; PORT validado y escucha 0.0.0.0 en producción. Build compila y postinstall genera Prisma; no migra ni carga seeds al arrancar |
| Persistencia | Diez modelos Prisma: Role, User, Service, BarberProfile, BarberService, WeeklyWorkInterval, ScheduleBlock, Appointment, AppointmentService, AppointmentAccessToken. UUID, FKs restrictivas, unicidad de usuario/perfil y asignaciones, snapshots y timestamps con zona |
| Migraciones | Cuatro SQL versionados. Última usa btree_gist, checks de límites, unicidad y exclusión GiST de reservas no canceladas; compatibles por inspección con PostgreSQL/Neon. No se ejecutaron |
| Seed | Roles básicos separados de demo; comandos explícitos. Autorización Neon por huella/destino en scripts especializados; no se ejecutaron seeds. No copiar cuentas locales |
| Registro/login | Público impone CLIENT; email normalizado + contraseña; no login por username. Bcrypt nuevo, Argon2id heredado. Controller entrega usuario y expiración, no JWT; accessToken interno del servicio no es una fuga HTTP |
| Sesión y permisos | JWT HS256 con issuer/audience y 15 min; cookie __Host en producción, HttpOnly/Secure/Lax, Path=/, sin Domain. Backend vuelve a consultar cuenta habilitada y rol. CSRF de origen exacto y cabecera en operaciones autenticadas |
| Profesionales | ADMIN crea cuenta BARBER, vincula perfil único, edita y baja lógica. Selector UI filtra BARBER elegibles; backend también admite cuentas ADMIN habilitadas por la regla histórica. Crear CLIENT como profesional se rechaza. Desactivación con reservas pendientes devuelve conflicto |
| Servicios | CRUD lógico con activación, precio decimal en texto y duración. ADMIN exclusivo para escrituras e inactivos. Asignación por profesional; regla de Combo completo exclusiva con sus componentes |
| Jornadas/bloqueos | ADMIN agrega/reemplaza/quita intervalos y gestiona bloqueos. Versión optimista y lock de profesional. Turnos futuros protegidos; jornadas partidas y horario argentino. Barbero nuevo requiere cuenta/perfil activos, servicios y semana |
| Reservas | Público sin cuenta: servicios → profesional/cualquiera → fecha → horario → datos → confirmación. Servidor recalcula cotización, hashes de payload, advisory lock por idempotencia, lock de profesional y GiST; snapshots de servicios |
| Disponibilidad | Hoy y próximos siete días, inicios futuros en pasos de 15 min, duración total 1–480, hasta cinco servicios. Domingo cerrado es dato de demo, no prohibición global del sistema |
| Gestión | Acceso de reserva por token distinto de JWT, guardado en sessionStorage de la pestaña; consulta/cancelación privada. ADMIN agenda global/manual; BARBER agenda propia y cambios permitidos sobre sus turnos |
| Estados | RESERVED → CANCELLED antes del inicio; COMPLETED/NO_SHOW después del fin. Repetir la misma acción es idempotente; estados finales incompatibles se rechazan |
| CLIENT | Registro/login y página de cuenta. No implementa historial personal de reservas, recuperación de contraseña ni pagos/notificaciones. No presentarlos como funciones existentes ni obligatorias sin rúbrica |
| UX | Formularios con validadores, errores, loading, empty states, página 404, navegación móvil con aria-expanded y Escape; Context de sesión compartido. Responsive completo y accesibilidad no certificados por pruebas exhaustivas |

No se hallaron imports rotos en typecheck/build ni marcadores evidentes de botones falsos en la búsqueda de TODO/FIXME/href vacío. Eso no equivale a demostrar cada interacción. El catálogo procede de API; negocio.ts contiene textos/avatares públicos y un filtro que sí limita indebidamente el catálogo, descrito abajo. La dependencia cors no se usa para habilitar CORS global: el navegador utiliza proxy del mismo origen; no es un bloqueo de integración.

## Pruebas ejecutadas ahora

| Ejecución | Resultado |
|---|---|
| Backend: auth-cookie, barber-onboarding, schedules, appointments, appointments-combo, services-estado, socket-proxy, production, admin-password | **154 aprobadas**, cero fallidas/omitidas |
| Frontend: siete suites TypeScript + sesion-formularios | **89 aprobadas**, cero fallidas/omitidas; incluye las 16 nuevas de sesión |
| Backend typecheck/build | Ambos aprobados |
| Frontend typecheck/lint/build | Todos aprobados; BARBEROS_API_URL pública solo en el proceso |
| npm audit --json --ignore-scripts, ambos proyectos | Cero avisos conocidos, incluyendo dependencias de desarrollo. No garantiza ausencia de vulnerabilidades no catalogadas |
| Reproducción de catálogo con equipoPublico real | Entrada Facu + Nuevo Profesional; salida solo Facu. Defecto reproducido sin base |
| Reproducción de duración de servicio | Schema acepta 481; obtenerCotizacion con servicio simulado rechaza SELECCION_INVALIDA. Defecto reproducido sin base |

Son **243 tests informados por Node**, incluyendo tests contenedores, más dos reproducciones diagnósticas. No son 243 recorridos visuales ni tests sobre PostgreSQL real. Backend no tiene script lint; no se declara aprobado un lint inexistente.

Se usó el registrador TypeScript existente y el wrapper temporal de la auditoría anterior, que bloquea pg.Client/Pool.connect y sustituye el loader tsx en subprocesos. El ENOMEM previo estaba en os.userInfo del loader, no en una aserción del negocio; no se volvió a provocar. No se modificaron aserciones de las suites. Se excluyeron los `*.integration.test.cjs` que requieren escribir PostgreSQL local; tampoco se ejecutaron comandos de seeds. No se probaron carreras reales, instalación desde cero ni migraciones en una base nueva.

### Evidencia visual anterior de esta misma sesión (H/R)

Después del despliegue d05270c, la sesión ADMIN activa estaba en el navegador integrado; Chrome seguía sin sesión. Se probó dos veces salir y volver de pestaña en cada formulario: Facu y 09:15 persistieron en Horarios; nombre nuevo en Barberos; nombre y precio en Servicios. Se descartaron los tres borradores sin guardarlos. Consola revisada sin errores capturados en ese recorrido. Logout mostró login; Horarios, Barberos y Servicios redirigieron luego a login por sesión expirada. No se reabrió Chrome ni se repitió login en esta auditoría para evitar otra captura de secretos.

Las escrituras funcionales de registro/reserva/cancelación de producción del 15/12 constan en `../pruebas-produccion.md`; son históricas y no se repitieron. Las pruebas extendidas temporales de horarios/cancelación anteriores sumaban 18 resultados: no se añaden al total nuevo.

## Hallazgos y reproducción

### S01 — P0: credenciales visibles en captura de otra pestaña

Incidente conocido y reconocido en esta sesión. No se reproducen valores, destinatarios privados ni capturas. No hay evidencia de explotación, pero no se puede seguir considerando secretas las credenciales de demostración afectadas. Rotación pendiente de autorización/procedimiento seguro. No hay endpoint existente para cambiar contraseña: `esquemaActualizarUsuario` solo acepta nombre, apellido, email y teléfono; admin:create tampoco rota, rechaza si ya existe ADMIN. No ejecutar esos mecanismos suponiendo que resuelven el incidente. Ver plan S01.

Logout elimina la cookie, no revoca globalmente JWT copiados. El JWT actual no incluye versión de contraseña; cambiar solo el hash no invalida por sí mismo un token ya emitido. Duran como máximo quince minutos. Cualquier necesidad de revocación inmediata requiere una decisión operativa autorizada, no debilitar validaciones ni rotar secretos sin permiso.

### F01 — P1 del MVP: profesionales nuevos ocultos en catálogo

Archivos: `Frontend/src/config/negocio.ts:17`, `Frontend/src/app/page.tsx`, `Frontend/src/app/barberos/page.tsx`. `equipoPublico` conserva solo nombres incluidos en negocio.equipo. Reproducir con dos objetos displayName Facu/Nuevo Profesional: se descarta el segundo. Renombrar un profesional conocido también puede ocultarlo. No se crearon perfiles para probarlo en producción.

Impacto acotado: Inicio y Barberos no reflejan íntegramente los perfiles públicos. `/reservar` usa `barberos.datos` directamente y no aplica este filtro: no se afirma que el profesional sea imposible de reservar. Solución mínima y aceptación en el plan; mantener avatares ilustrados como decoración, no autorización por nombre. Su obligatoriedad académica exacta sigue pendiente de rúbrica.

### F02 — P2: servicio aceptado pero imposible de cotizar por duración

`Backend/src/modules/services/services.schemas.ts` y `Frontend/src/lib/servicios-panel.ts` permiten hasta 2147483647 minutos; `appointments.availability.ts` limita el total a 480. El caso 481 pasa alta y falla cotización con 400. Catálogo demo 10/20/30/60 no está afectado. No cambiar esta regla hoy sin acordar alcance; registrar el límite y no crear servicios fuera de él durante la exposición.

### F03 — P2: documentos con estados y conteos históricos

README, requisitos-bootcamp y pruebas-produccion conservan pendientes o conteos del 15/12. No son evidencia del estado académico actual. Esta carpeta establece el estado auditado sin sobrescribirlos. No utilizar las menciones antiguas de publicación pendiente o 97/70 tests como diagnóstico actual.

### Hallazgos de robustez no bloqueantes / límites

- Socket mode ignora headers de IP falsificados: seguro frente a ese bypass, pero clientes pueden compartir cuotas. Registro 10/15 min, disponibilidad 120/min y otras cuotas en memoria; una instancia. No se saturó producción.
- CuentaCliente aún usa useConsulta con revalidación de foco, pero no contiene borradores administrativos: no es reproducción del defecto corregido del panel.
- Renombrar servicios sensibles puede cambiar la clasificación del combo por nombre; hay advertencia UI. Conservar los nombres/regla actuales, no rediseñar hoy.
- No hay log estructurado de errores inesperados en manejarErrores; 500 se sanitiza. No se atribuye el incidente de horarios a un fallo persistente sin respuesta HTTP concreta.
- Advertencias de npm cache-dir en Vercel y sslmode/pg son H, no lectura nueva de logs Render. No son fallos confirmados del arranque actual; no cambiar TLS por suposición.
- Catalogación pública solo toma primera página hasta 100. No afecta los cuatro servicios y cuatro profesionales actuales; no implica catálogo ilimitado.
- Falta prueba móvil visual sistemática, lector de pantalla, carrera real de dos reservas, roles autenticados actuales tras rotar y comprobación fresca del commit Render.

### Horarios: no confundir validación con defecto

400: horas HH:mm, campos vacíos, inicio/fin inválidos, superposición. 409 TURNOS_AFECTADOS: se excluye una reserva futura, incluso fuera del rango visible de bloqueos. 409 AGENDA_DESACTUALIZADA: servicios, bloqueos o jornada cambiaron versión; requiere recargar. Nuevo perfil sin servicios/semana no ofrece slots. ADMIN escribe; BARBER no puede editar jornadas. Estos son controles previstos. El defecto de foco está corregido y publicado; no rehacerlo. Para otro fallo se necesitan barbero, intervalo anterior/nuevo, ruta, estado HTTP y código, nunca cookies ni datos personales.

## Seguridad de archivos e historial

Inspección de nombres versionados: ningún .env real; ejemplos y scripts separados; .gitignore excluye secretos y artefactos. Escaneo acotado de **266 blobs de texto** alcanzables por `git rev-list --all`: patrones de conexiones con credenciales, claves privadas y tokens de proveedor; solo coincidencias revisadas como placeholders en .env.example y fixtures explícitas ep-fixture en tests Neon. No se imprimieron coincidencias ni se leyeron secretos privados de AppData. No es certificación de ausencia de cualquier secreto, de ramas remotas no disponibles o de archivos binarios. La exposición de navegador es independiente del resultado del escaneo Git.

## Decisión de entrega y límites

No hay bloqueo de compilación ni fallo de health confirmado. No declarar el proyecto libre de riesgos ni 100% conforme: S01 y el PDF faltante son pendientes reales. No agregar historial CLIENT, pagos, recuperación general o nuevos módulos sin que la fuente oficial los haga obligatorios. Crew Control y la entrega de Academy no se consideran aprobados por haber pasado tests.

## INSTRUCCIONES DE CONTINUIDAD PARA FASE 2

Leer primero `01-plan-implementacion.md` y `01-matriz-requisitos.md`. Baseline d05270c; no reimplementar la corrección de foco. Esta fase termina con documentación. Para corregir código o efectuar rotaciones/escrituras/deploy se requiere autorización nueva; nunca usar credenciales observadas accidentalmente. Conservar los controles de horarios, combo, roles, CSRF y restricciones de destino. No repetir la auditoría completa: resolver S01, obtener rúbrica, completar filas desconocidas y ejecutar solo la regresión relevante.
