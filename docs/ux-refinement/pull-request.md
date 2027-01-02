Refina la UI/UX pública y los paneles de BarberOS y corrige el transporte de instantes PostgreSQL. Al crear un bloqueo de día completo en una sesión Buenos Aires, PrismaPg 7.10.1 enviaba `03:00Z` sin zona y PostgreSQL guardaba `06:00Z`; otro defecto de lectura podía devolver `03:00Z` y ocultar la escritura desplazada. Ahora HTTP, Prisma y SQL conservan el mismo instante en UTC y Buenos Aires.

La compatibilidad `PrismaPgInstants` conserva la zona de los parámetros y respeta los offsets de TIMESTAMPTZ al leer, en consultas normales, transacciones y reconexiones. No fuerza UTC en la sesión ni modifica esquema, migraciones o filas históricas. Mantiene las reglas de reserva, disponibilidad, idempotencia, cancelación y permisos. No se editó node_modules ni se actualizó Prisma.

El refinamiento UI/UX incluye catálogos dinámicos compactos, fuentes locales, estados comprensibles y reserva con resumen móvil accesible. Corrige también nombres extensos, estado accesible de tarjetas de agenda y cierre prematuro del detalle en Strict Mode. Las cuatro actualizaciones transitivas anteriores del tooling frontend permanecen evaluadas, sin nuevos cambios de dependencias en la corrección de fechas.

## Validación final

- 150 pruebas frontend aprobadas; typecheck, lint y build aprobados.
- 202 pruebas unitarias backend aprobadas, incluidos los 16 casos puros de horarios; build y typecheck aprobados.
- Cinco suites de integración backend aprobadas por cada clúster real aislado: UTC y America/Buenos_Aires.
- La nueva regresión comprueba bloqueo completo, comparación HTTP/SQL, reserva, disponibilidad, cancelación, milisegundos, arrays/nulos, reconexión y preservación de reservas existentes. Dentro de cada clúster cambia explícitamente la zona de sesión entre UTC y Buenos Aires, sin que la corrección la fuerce.
- Persistencia de reserva y cancelación tras reiniciar Express y PostgreSQL verificada en ambas zonas.
- Comparación previa conservada: UTC 4/4; Buenos Aires 3/4 con el fallo original. No se alteró su expectativa para ocultarlo.
- El aviso mysql2/Prisma sigue registrado: mecanismo MySQL no aplicable a las rutas PostgreSQL evaluadas; no se fuerza una actualización para silenciarlo.

## Pendientes y límites

- [ ] Android físico: PENDIENTE, con checklist manual.
- [ ] PDF original de BarberOS: PENDIENTE de recepción y comparación. AgroMatch excluido.
- [ ] Integración de navegador/frontend con backend real y verificaciones de publicación, en la etapa autorizada.
- No se inspeccionaron ni repararon datos de producción. Si existieran filas escritas incorrectamente con el codec anterior, necesitan una revisión específica de procedencia: no se puede restar tres horas indiscriminadamente. Los instantes existentes se conservan; no se reinterpretan ni se aplica backfill.

**Mantener PR Draft, sin auto-merge. No integrar a main ni desplegar producción.** La integración GitHub/Vercel existente puede generar previews al hacer push; esto no constituye aprobación de publicación. No se modificaron Vercel, Render ni configuraciones Neon.

[Causa raíz y comparación](https://github.com/Fseiber/BarberOS/blob/feature/barberos-ux-refinement/docs/ux-refinement/incidencia-zona-horaria.md) · [Auditoría y cierre](https://github.com/Fseiber/BarberOS/blob/feature/barberos-ux-refinement/docs/ux-refinement/cierre-revision.md) · [Decisión mysql2](https://github.com/Fseiber/BarberOS/blob/feature/barberos-ux-refinement/docs/ux-refinement/decision-mysql2-prisma.md) · [Checklist Android](https://github.com/Fseiber/BarberOS/blob/feature/barberos-ux-refinement/docs/ux-refinement/checklist-android-fisico.md).
