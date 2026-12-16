# Edición numérica de horas semanales — corrección local

## Causa y alcance

El input de Horarios usa teclado numérico (`inputMode="numeric"`) y el validador exige HH:mm. En Android, borrar los dos puntos dejaba al usuario sin forma sencilla de recuperarlos. Los eventos onChange conservaban el texto, pero no existía normalización antes de validar/enviar.

Se modificaron solo `HorariosPanel.tsx`, `lib/horarios-panel.ts` y se agregó `tests/horarios-android.test.cjs`, además de este informe. Respaldo previo fuera del repo: `%TEMP%/BarberOS-respaldo-android-20261216-162938/`.

El estado editable conserva cada pulsación sin máscara ni inserción automática de separadores. `normalizarHoraSemanal` convierte exactamente cuatro dígitos válidos a HH:mm. Se aplica al blur de ambos campos y nuevamente sobre una copia antes de validar y guardar, incluso si no hubo blur. Valores inválidos o incompletos se conservan y no se envían. No se aceptan puntos como separador ni se adivinan dígitos faltantes.

Inicio admite 00:00–23:59; fin admite además 24:00. 2400 se convierte únicamente como fin. Se conservan formato final estricto, inicio anterior al fin, superposiciones, versiones y permisos. No se cambió backend, contrato HTTP, Prisma, sesión, reservas, servicios ni bloqueos.

## Validación ejecutada

| Verificación | Resultado |
|---|---|
| Tests nuevos de edición numérica | 26 aprobados |
| Suite frontend completa | 129 aprobados (incluye los 26 nuevos, horarios y las 16 regresiones de sesión) |
| Suite schedules backend | 16 aprobados, backend intacto |
| Typecheck frontend | Aprobado |
| Lint frontend | Aprobado, sin warnings |
| Build frontend | Aprobado |

El caso principal monta HorariosPanel y proveedor reales con React DOM, vacía el fin, simula onChange carácter por carácter para 1430, ejecuta blur y Guardar, y captura el PUT real del cliente API mediante fetch simulado. Comprueba cuerpo HH:mm aceptado por el esquema real del backend, respuesta exitosa y lectura de 14:30 tras recargar y volver a montar el panel. Persistencia exclusivamente en memoria; no se escribieron horarios de PostgreSQL o Neon.

También se cubrieron guardar sin blur; inicio 0900 y fin 1800; horas manuales HH:mm; cambios de valor equivalentes a pegado, borrado y edición intermedia; vacío/incompletos; 2400/24:00 por campo; horas imposibles; orden y solapamiento; HTTP 400 y ambos conflictos 409; preservación del borrador incompleto durante revalidación de sesión. Los tests de DOM mínimo no reproducen el teclado Android ni su selección/cursor nativos: el pegado/edición se simula mediante el valor de onChange, no mediante el portapapeles del sistema.

Comandos desde Frontend:

```powershell
node --test tests/horarios-android.test.cjs
node --require ../Backend/tests/helpers/register-typescript.cjs --test tests/*.test.ts tests/*.test.cjs
$env:BARBEROS_API_URL='https://barberos-api-oese.onrender.com'
npm run typecheck
npm run lint
npm run build
```

La suite schedules se ejecutó desde Backend con el registrador TypeScript alternativo y wrapper externo que bloquea pg.connect, sin servidor ni consultas reales. No hubo ENOMEM en esta ejecución. No se instalaron dependencias.

## Pendiente obligatorio: Android real

**Implementación local validada automáticamente; no declarar cerrado el bug en Android hasta esta prueba.** No se tuvo acceso a un dispositivo Android real ni se publicó la corrección.

En una instalación de prueba aislada con esta versión: iniciar ADMIN, seleccionar intervalo, borrar completamente fin, escribir 1430 usando el teclado numérico, guardar y recargar; debe verse 14:30. Repetir al guardar sin blur explícito, con inicio 0900, borrado de dos puntos, selección/edición intermedia y pegado desde el teclado real. Confirmar 2400 solo para fin y rechazo de horas imposibles sin sustitución silenciosa. Verificar que mover el cursor no lo salte durante onChange. Registrar modelo de dispositivo, navegador y teclado, sin credenciales.

Para este recorrido se necesita una base de prueba y autorización de sus escrituras. Esta tarea no autoriza guardar horarios de producción. Para publicar hacen falta autorización posterior de push/deploy y revisión de estado remoto; no se requieren migraciones, nuevas variables ni backend nuevo.
