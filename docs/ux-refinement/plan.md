# Refinamiento UX — plan y referencia

Base: d0426bf. Rama: feature/barberos-ux-refinement. Fetch realizado; HEAD y origin/main sin divergencias. Árbol inicialmente limpio. Se trabaja en la copia de Documents, no en la ruta Desktop histórica del pedido.

No se recibió «BarberOS propuesta de rediseño UI UX.pdf»: el único adjunto disponible es Texto pegado.txt. Se implementan los criterios explícitos del pedido; la comparación con el PDF queda pendiente. No se sustituyen los PDF históricos de docs/entregables por esa referencia.

1. Estados con texto, símbolo y contraste; mensajes comprensibles; advertencia de acceso privado tras confirmar.
2. Revisar Button, foco, controles, reglas CSS duplicadas y tipografía local con licencia.
3. Compactar inicio, profesionales con iniciales por ID y carta de precios con datos API.
4. Simplificar pasos y selección; resumen móvil desplegable accesible, sin duplicar confirmación; ticket tricolor.
5. Contraseñas visibles/ocultas, cuenta, agenda y paneles legibles; conservar normalización Android y borradores.

Validación por etapa: suite frontend, typecheck, lint y build con API https://api.example.invalid (sin producción). Recorridos visuales y flujo de reservas con transporte aislado cuando estén disponibles. No se modifican backend, contratos, seguridad, reglas de negocio ni configuración de producción. No push, merge o deploy.

Referencia inicial: primera suite 112 aprobadas y un archivo fallido por dependencia Zod backend ausente. Se instala Backend con --ignore-scripts para ejecutar el esquema real de la regresión Android, sin generar Prisma ni acceder a PostgreSQL. npm ci frontend informa 3 vulnerabilidades (2 moderadas, 1 alta); no se actualizan dependencias dentro del refinamiento visual.
