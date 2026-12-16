# Diseño documentado después de implementar el MVP

Creación: **16/12/2026**, zona America/Buenos_Aires. Estos wireframes se prepararon después de implementar BarberOS, mediante asistencia de Codex y a solicitud del propietario. No son mockups históricos, capturas de producción ni prueba de que el diseño precedió al desarrollo. No atribuyen el diseño original a un integrante.

## Visualización

Abrir [index.html](index.html) en un navegador: galería local, responsive, imprimible y sin dependencias, JavaScript ni conexiones a la API. En GitHub, usar las imágenes de esta página o abrir cada SVG; GitHub no ejecuta la galería HTML como sitio. Los diagramas son estáticos: sus botones son representaciones, no controles de la aplicación.

| Lámina | Pantallas y fuente inspeccionada |
|---|---|
| [01 · Inicio y catálogo](01-inicio-catalogo.svg) | Inicio observado en producción; `Frontend/src/app/page.tsx`, `servicios/page.tsx`, `components/services/ServiceCard.tsx` |
| [02 · Selección de turno](02-seleccion-turno.svg) | `Frontend/src/components/reservas/FormularioReserva.tsx`, `ProgresoReserva.tsx`, `ResumenReserva.tsx` |
| [03 · Resumen y gestión](03-resumen-gestion.svg) | `FormularioReserva.tsx`, `ResumenReserva.tsx`, `GestionReserva.tsx` en componentes/reservas |
| [04 · Login y registro](04-login-registro.svg) | Ambos observados en producción; `Frontend/src/components/panel/FormularioLogin.tsx`, `FormularioRegistro.tsx` |
| [05 · Agenda administrativa](05-agenda-administrativa.svg) | `Frontend/src/components/panel/Agenda.tsx`, `MarcoPanel.tsx`, `CalendarioSemana.tsx`, `DetalleTurnoAgenda.tsx` |
| [06 · Gestión](06-gestion.svg) | `Frontend/src/components/panel/ServiciosPanel.tsx`, `BarberosPanel.tsx`, `HorariosPanel.tsx`, `FormularioServicio.tsx`, `FormularioBarbero.tsx`, `AsignarServicios.tsx` |

Referencias de contexto: [aplicación publicada](https://barberos-web-alpha.vercel.app), [README principal](../../README.md), [modelo relacional documentado](modelo-datos.md), [esquema Prisma original](../../Backend/prisma/schema.prisma), [organización del equipo](../organizacion-equipo.md).

## Observación y límites

- Se consultaron Inicio, Registro y Login en el navegador el 16/12/2026, sin enviar formularios ni autenticarse.
- `/reservar` mostró «Preparando la reserva…» durante la consulta. Las etapas del wireframe se reconstruyeron del componente implementado, no de una nueva prueba completa en producción. Ese estado de carga no permite diagnosticar por sí solo una falla permanente.
- Agenda, gestión administrativa y detalle privado se documentaron desde sus componentes. No se abrió una sesión ADMIN ni se consultaron reservas o clientes reales.
- Las etapas de reserva y los estados de cancelación se reúnen en láminas para explicar el flujo: no aparecen todos simultáneamente. La agenda se representa como calendario, sin copiar reservas existentes.
- Se simplifican colores, medidas y distribución. No se pretende reproducir píxeles ni certificar el comportamiento responsive completo; los controles, contenido y jerarquía provienen de la implementación.
- Los campos privados están vacíos o usan marcadores. Fechas, horarios seleccionados, IDs, nombres de clientes, contraseñas, tokens y cookies reales no se incluyen.
- No hay acciones de escritura ni conexiones a PostgreSQL en estos archivos. No se modificó la aplicación.

## Láminas

![Inicio y catálogo](01-inicio-catalogo.svg)

![Selección de turno](02-seleccion-turno.svg)

![Resumen y gestión](03-resumen-gestion.svg)

![Login y registro](04-login-registro.svg)

![Agenda administrativa](05-agenda-administrativa.svg)

![Gestión de servicios, profesionales y horarios](06-gestion.svg)

## Evidencia para Crew Control — Diseño

Este paquete y el modelo Prisma permiten proponer documentación del estado actual del diseño. **No se marcó el checkpoint**. Antes de cargarlo:

1. Revisar las láminas y sus límites; confirmar con el mentor que acepta documentación posterior al MVP para este checkpoint, cuyo vencimiento registrado era 04/12.
2. Publicar manualmente estos archivos cuando el propietario lo decida; los archivos locales todavía no son enlaces públicos.
3. Usar como evidencia la URL de GitHub a `docs/diseno/README.md`, que muestra las seis imágenes, y la URL de `docs/diseno/modelo-datos.md` o del esquema Prisma. Comprobar acceso desde otra sesión.
4. Solo después, con autorización, cargar los enlaces y actualizar el estado en Crew Control. No inventar fecha de diseño original ni afirmar entrega dentro del plazo.
