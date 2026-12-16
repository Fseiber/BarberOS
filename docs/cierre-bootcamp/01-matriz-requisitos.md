# Matriz de requisitos y evidencia — 16/12/2026

Actualización de fase 2: F01 corregido y probado **solo localmente**, ver [resultado](02-implementacion.md). No se publicó ni se volvió a certificar producción. Las demás filas conservan el alcance y la evidencia de fase 1.

La obligatoriedad solo se afirma para el texto visible de la exportación oficial de Academy, páginas 1–2, hash y límites descritos en [auditoría](01-auditoria.md). La rúbrica adjunta no está disponible: su enlace devuelve 401. Los checkpoints no sustituyen requisitos técnicos.

Niveles: R producción observada; M mocks; I inspección; H evidencia anterior de la misma sesión; P pendiente. Cumplido significa satisfecho dentro del alcance indicado, no garantía universal. P1 de evaluación puede ser falta de evidencia, no un defecto de código.

## Obligaciones oficiales visibles

| ID | Requisito | Estado | Evidencia | Criticidad pendiente |
|---|---|---|---|---|
| O01 | Fullstack con backend autenticado | Cumplido | R/I: Next proxy /api; Express auth y contratos; H login ADMIN; M auth-cookie | — |
| O02 | Next o React, TypeScript y Tailwind | Cumplido | I: Frontend/package.json, tsconfig.json, globals.css; build aprobado | — |
| O03 | Backend correspondiente a Node | Cumplido | I: Backend/package.json, src/app.ts, server.ts, módulos Express | — |
| O04 | Temática libre | Cumplido | Barbería, catálogo, disponibilidad y agenda | — |
| O05 | App publicada y funcionando | Parcial en producción | R/H fase 1: health, navegación/login/logout; F01 corregido localmente con 14 regresiones; no todo flujo fue probado contra DB | Pendiente publicar F01 con autorización |
| O06 | URL GitHub | Cumplido | R git ls-remote: Fseiber/BarberOS main d05270c | — |
| O07 | README instalar/configurar variables/ejecutar | Cumplido en contenido | I README versionado, ejemplos, scripts y advertencias; instalación limpia no repetida | P2 actualización histórica |
| O08 | URL desplegada | Cumplido | R/H https://barberos-web-alpha.vercel.app; Vercel success d05270c | — |
| O09 | Proyecto cargado en Crew Control | Pendiente de verificación actual | No se consultó plataforma autenticada; contexto anterior no es comprobante actual | P1 evaluación |
| O10 | Tarea completa con entregables en Academy | Pendiente de verificación actual | PDF del 12/12 dice sin entregar; no inferir estado al 16/12 | P1 evaluación |
| O11 | Equipo de hasta 5 y registro correcto | Pendiente | No se infieren integrantes de autoría GitHub ni de cuentas demo | P1 evaluación |
| O12 | Entrega antes 17/12/2026 23:59 Argentina | Pendiente de comprobante | Fecha oficial visible; falta constancia actual de entrega | P1 evaluación |
| O13 | Exposición/selección de proyectos | Pendiente de confirmación docente | Límite exposición 14/12; seleccionados 18/12. No exponer no impide aprobar | P2 administrativo |
| O14 | Mínimos, extras y rúbrica del adjunto | Pendiente; bloquea certificación integral | PDF Proyecto final integrador - Tu app fullstack inaccesible sin login | P1 evaluación |

## Referencias técnicas recordadas y auditoría del MVP

Para esta tabla, la obligatoriedad exacta en la rúbrica queda **por confirmar**, incluso cuando la implementación está comprobada.

| ID | Requisito/funcionalidad | Estado | Archivo/funcionalidad y nivel de evidencia | Pendiente/criticidad |
|---|---|---|---|---|
| T01 | Bcrypt nuevo, compatibilidad Argon2id | Cumplido M/I | auth/passwords.ts; auth-cookie.test.cjs | R login con credenciales rotadas pendiente |
| T02 | JWT protegido, no accesible en JSON/storage | Cumplido M/I | auth.tokens.ts, auth.cookies.ts, auth.controller.ts; JWT de servicio interno se filtra correctamente del DTO | S01 independiente, P0 |
| T03 | Login email + contraseña | Cumplido M/H | auth.schemas.ts; FormularioLogin; no username | Obligatoriedad username no conocida |
| T04 | Registro CLIENT impuesto por servidor | Cumplido M/H | registrarCliente y esquemaRegistro; auth-cookie | No se registraron usuarios reales ahora |
| T05 | Logout y expiración | Cumplido M/H | provider/hook; cookies; logout visual y rutas protegidas verificados en sesión | JWT copiado no revocable globalmente: límite conocido |
| T06 | Al menos una ruta protegida | Cumplido M/R/H | /api/users ADMIN; GET auth/me 401; Horarios/Barberos/Servicios vuelven a login tras logout | — |
| T07 | CSRF/orígenes permitidos | Cumplido M/I | csrf.middleware.ts, auth.routes.ts; headers y allowlist exacta | Config cloud actual no releída |
| T08 | Roles ADMIN/BARBER/CLIENT | Cumplido M/I | auth.middleware + requireRole; permisos-panel.ts; tests 401/403 | No nuevas sesiones BARBER/CLIENT en producción |
| T09 | BARBER agenda exclusivamente propia | Cumplido M/I | appointments/me, listarReservas(userId); agenda-semanal tests | H login previo, no repetido |
| T10 | Alta cuenta BARBER por ADMIN | Cumplido M/H UI | POST /users; FormularioCuentaBarbero; permisos y roles backend | Formulario no enviado en producción |
| T11 | User→perfil único y elegibilidad | Cumplido M/I | userId @unique; barbers.service; selector usuariosSinPerfil | Regla histórica backend admite también ADMIN; CLIENT rechazado |
| T12 | Consulta/edición/baja lógica de profesional | Cumplido M/I | barbers.service; BarberosPanel y formularios | R escritura pendiente si se exige demo real |
| T13 | Asignar/retirar servicios | Cumplido M/I | PUT barbers/:id/services; AsignarServicios | No se cambiaron asignaciones reales |
| T14 | Catálogo de nuevos profesionales | Cumplido localmente M/I; producción pendiente | equipoPublico conserva todos los perfiles; Inicio/Barberos sin textos rígidos; 14 regresiones con render real y datos simulados | F01 resuelto localmente, sin push/deploy; disponibilidad intacta |
| T15 | Servicios CRUD lógico/reactivación | Cumplido M/I | services rutas/controller/service; ServiciosPanel; services-estado tests | F02 P2 límites de duración |
| T16 | Precio/duración/validación de formularios | Parcial | Zod y validarServicio; alta acepta 481, cotización no | F02 P2, catálogo demo no afectado |
| T17 | Combo exclusivo | Cumplido M/I | appointments.selection.ts; seleccion-servicios; appointments-combo tests | No alterar nombres ni regla en esta fase |
| T18 | Horario semanal, jornadas partidas y borrado | Cumplido M/H | schedules schemas/service; HorariosPanel; pruebas extendidas anteriores | Guardado real no realizado ahora |
| T19 | Domingo cerrado demo | Evidencia histórica, sin reconteo DB | demo-seed.ts Mon–Sat; catálogo y textos no sustituyen consulta de intervalos actuales | P prueba directa si requerida |
| T20 | Bloqueos y conflictos | Cumplido M/I | schedules.service + appointment-guards; TURNOS_AFECTADOS y AGENDA_DESACTUALIZADA | Requiere detalle HTTP ante otro incidente |
| T21 | Recuperar foco conserva borradores | Cumplido M/H producción | useSesionVerificada; 16 tests; visual Horarios/Barberos/Servicios en sesión | d05270c publicado, no pendiente de implementación |
| T22 | Disponibilidad Argentina/ventana/solapamientos | Cumplido M/I | dates.ts, booking.rules.ts, availability.ts; pasos 15 min y hoy+7 | No saturar ni simular carreras en producción |
| T23 | Flujo público completo de reserva | Cumplido M/H, no repetido R ahora | FormularioReserva + appointments.service; confirmación controlada anterior documentada | No afirmar nueva reserva creada |
| T24 | Persistencia y snapshots reales | Parcial en verificación actual | I Prisma/SQL; M mocks; H carga/migraciones y reserva anterior; R health solo SELECT 1 | Base desechable para nueva prueba completa |
| T25 | Idempotencia | Cumplido M/I/H | advisory lock, hash único, replay y payload; pruebas HTTP simuladas y registro anterior | Carrera concurrente real pendiente |
| T26 | Prevención de solapamiento concurrente | Parcial en verificación | I FOR UPDATE + GiST; M traducción 23P01; no carrera real actual | Validar en PostgreSQL aislado |
| T27 | Cancelar y liberar horario | Cumplido I/M/H | cambiarReserva, filtro RESERVED de disponibilidad; prueba controlada histórica | No cancelaciones de datos reales ahora |
| T28 | RESERVED/COMPLETED/CANCELLED/NO_SHOW | Cumplido I/M/H | transiciones y guards; tests temporales anteriores de cancelación/estados | No alterar reglas |
| T29 | Agenda semanal y filtros | Cumplido M/I/H | Agenda, CalendarioSemana; /appointments y /me; paginación de helpers | UI móvil completa pendiente |
| T30 | Navegación, formularios, loading y 404 | Cumplido M/I/R/H | Navbar, componentes validados, loading.tsx y not-found.tsx; GET inexistente 404 | No recorrido exhaustivo de cada botón |
| T31 | Estado compartido | Cumplido I/M | Contexto de sesión en ProveedorSesion y hooks; no Redux, si se exigiera confirmar alternativa con rúbrica | — |
| T32 | Responsive y accesibilidad básica | Parcial | I breakpoints, labels, foco de errores, navegación aria; H escritorio | Revisar 360/390 px, teclado y lector; no certificación WCAG |
| T33 | Integración HTTP y errores | Cumplido M/R/I | lib/api, rewrite; health 200, auth/me 401; errores sanitizados | 500 sin logs estructurados P2 |
| T34 | Variables documentadas/desarrollo local | Cumplido I/M | .env.example y production.ts/config; fail-fast producción | No se leen .env reales; no instalación limpia repetida |
| T35 | Proxy y rate limits | Cumplido M/I | socket sin XFF, clave IPv4/IPv6 y 429; CIDR regresión | Cuotas compartidas/memoria: P2 conocido |
| T36 | Dependencias | Sin avisos conocidos en consulta actual | npm audit: 0 frontend, 0 backend | No garantiza inexistencia de fallos nuevos |
| T37 | Secretos de producción | Parcial / incidente pendiente | Scan Git acotado sin secretos confirmados; exposición navegador reconocida | S01 P0 rotación pendiente |
| T38 | Datos demo reproducibles | Cumplido I; H carga previa | roles/demo separados; 4 servicios, 4 barberos, 16 asignaciones, 48 intervalos previstos por seed | No reconteo en Neon ni afirmación de 24 reservas demo |
| T39 | Historia CLIENT, pagos, email, recuperación contraseña | No implementado | CuentaCliente solo informa sesión; README lo declara | No obligatorios confirmados; fuera del plan hasta leer rúbrica |
| T40 | Mockups/modelo/documentación de equipo | Existe evidencia documental I | docs/diseno, Prisma, entregables y organizacion-equipo | No atribuir tareas ni certificar acceso de integrantes sin plataforma |

## INSTRUCCIONES DE CONTINUIDAD PARA FASE 2

Completar O09–O14 con evidencia oficial actual antes de afirmar conformidad total. Si el adjunto agrega requisitos, crear filas nuevas con referencia a página; no reinterpretar esta tabla como rúbrica. Conservar los niveles M/I/H al reutilizar resultados. Aplicar únicamente las tareas priorizadas del [plan](01-plan-implementacion.md) con autorización correspondiente.

## INSTRUCCIONES DE CONTINUIDAD PARA FASE 3

Consultar [continuidad de fase 3](02-continuidad-fase-3.md). No volver a corregir F01 ni la sesión d05270c. T14 está validado localmente, no en Vercel. S01 sigue P0 y requiere autorización específica; O09–O14 siguen sin evidencia oficial actual. F02/P2 no se modificó.
