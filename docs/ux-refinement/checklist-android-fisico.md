# BarberOS — validación manual en Android físico

Estado general: **PENDIENTE**. No existe evidencia de ejecución en un teléfono físico. Las pruebas automatizadas y los tamaños de navegador no reemplazan esta validación.

## Preparación y registro

- [ ] Registrar fecha, persona que ejecuta, modelo de teléfono, versión Android, navegador y versión, teclado y versión, tamaño de texto/zoom y orientación inicial.
- [ ] Registrar URL de la versión candidata y SHA exacto. Debe usar Express real y una base PostgreSQL de pruebas identificada y autorizada. No ejecutar escrituras contra producción.
- [ ] Disponer de cuentas ADMIN, BARBER y CLIENT de pruebas, un profesional y servicios descartables, y horarios futuros sin reservas ajenas. Identificar los datos creados para su limpieza autorizada posterior.
- [ ] Grabar pantalla desde antes de escribir; ocultar credenciales, tokens y datos personales. Anotar resultado esperado, observado, evidencia e incidencia por caso.

## Horarios: teclado Android y persistencia

- [ ] ADMIN → Horarios → profesional de pruebas. Agregar un intervalo en un día descartable. Vaciar inicio, escribir `0900`; vaciar fin, escribir `1430`.
- [ ] Sin salir del campo fin ni pulsar otro control, tocar **Guardar horario** con el teclado abierto. Debe guardar 09:00–14:30 una sola vez. El resumen de borrador debe reflejar las horas; el mensaje de éxito solo debe aparecer tras respuesta de la API.
- [ ] Recargar la página y volver a elegir el profesional: debe persistir exactamente 09:00–14:30. Verificar también con formato `09:00` / `14:30`.
- [ ] Borrar por completo un campo, escribir de nuevo y pegar `1430`. Probar edición del medio de la cadena y movimiento del cursor: no debe perder dígitos ni saltar de campo.
- [ ] Comprobar que `2400`/`24:00` se admite únicamente como fin de jornada, según las reglas existentes. Como inicio debe rechazarse; `2460`, `2360`, letras y un intervalo con fin anterior al inicio deben mostrar error y conservar el borrador sin falso éxito.
- [ ] Crear una superposición con otro intervalo descartable: debe rechazarse con mensaje legible y sin aplicar cambios parciales.
- [ ] Con un campo enfocado y borrador sin guardar, cambiar de aplicación y volver. La revalidación de sesión no debe borrar el texto, sustituir el formulario o perder el foco innecesariamente.
- [ ] En una segunda sesión de pruebas, cambiar la versión del horario. Guardar el borrador anterior debe presentar el conflicto, conservarlo para revisar y permitir cargar la versión actual explícitamente.

## Reserva pública y gestión

- [ ] Abrir Inicio → Servicios → Reservar; verificar preselección correcta por ID. Repetir desde un profesional.
- [ ] Recorrer los cinco pasos; volver y avanzar. Conservar servicios, profesional, fecha y horario compatibles. Precio y duración deben corresponder a la cotización de la API.
- [ ] Abrir y cerrar el resumen móvil con toque y teclado/TalkBack. No debe tapar campos, mensajes ni navegación. No debe haber desplazamiento horizontal a tamaño de texto normal y aumentado.
- [ ] En “Tus datos”, abrir teclado para nombre, teléfono y notas. Desplazarse hasta confirmar: el botón debe ser alcanzable y estable, sin tapar el campo activo ni moverse durante el toque.
- [ ] Introducir datos inválidos: errores asociados al campo, legibles, sin perder otros datos. Corregirlos y confirmar una reserva de prueba.
- [ ] Tocar Confirmar dos veces rápidamente y simular red lenta: debe crearse una sola reserva; durante el envío debe indicarse el estado y bloquearse el doble envío. Un reintento tras una respuesta incierta debe conservar la idempotencia.
- [ ] Tras éxito, verificar fecha, hora de Argentina, profesional, servicios, importe y aviso sobre el acceso privado de esta pestaña. Recargar esa misma pestaña y comprobar la consulta.
- [ ] En otra pestaña o dispositivo sin acceso privado, abrir la URL de gestión: no debe exponer los datos del turno. No copiar ni adjuntar tokens a la evidencia.
- [ ] En la pestaña autorizada, iniciar cancelación, abortar y verificar que sigue reservada. Confirmar luego la cancelación de la reserva de prueba: mostrar Cancelado solo tras respuesta real y persistir al recargar.

## Panel, accesibilidad y sesión

- [ ] ADMIN: abrir agenda, cambiar día/semana y filtros existentes. Los cuatro estados deben distinguirse por texto y símbolo además del color.
- [ ] Abrir detalle de un turno: enfocar el diálogo; al cerrarlo volver a la tarjeta que lo abrió. Con teclado externo, probar Tab/Shift+Tab y Escape. Con TalkBack, anunciar cliente, hora, profesional y estado.
- [ ] Probar servicios, profesionales activos/inactivos, confirmaciones de baja lógica y errores de conflicto usando exclusivamente los datos de prueba.
- [ ] BARBER: ver únicamente su agenda y próximo turno; no mostrar controles ADMIN. CLIENT: acceder a su cuenta y reserva sin acceso al panel administrativo.
- [ ] Mostrar/ocultar contraseña debe conservar el valor y no enviar el formulario. Comprobar sesión vigente, expiración y cierre de sesión; Atrás no debe recuperar acceso autorizado a datos privados.
- [ ] Probar menú, enlaces, controles y mensajes con TalkBack; foco visible con teclado externo, orden lógico, etiquetas comprensibles y controles alcanzables.
- [ ] Rotar a horizontal y volver a vertical con un borrador abierto. Revisar texto aumentado, barras del navegador y botón Atrás del sistema. Repetir con movimiento reducido activado.
- [ ] Simular desconexión: mostrar error y reintento sin falso éxito ni pérdida del borrador. Recuperar red y comprobar el resultado real antes de repetir una escritura.

## Cierre obligatorio

| Campo | Valor por completar |
|---|---|
| Dispositivo / Android / navegador / teclado | PENDIENTE |
| URL y SHA candidato / API y base aisladas | PENDIENTE |
| Fecha / responsable | PENDIENTE |
| Casos aprobados / fallidos / no ejecutados | PENDIENTE |
| Evidencias e incidencias | PENDIENTE |
| Datos de prueba y limpieza autorizada | PENDIENTE |
| Veredicto Android físico | PENDIENTE |

No marcar APROBADO sin resultados observados y evidencia. Una falla crítica de guardado, permisos, duplicación de reservas, cancelación o pérdida de datos bloquea la publicación hasta corregirla y repetir el caso.
