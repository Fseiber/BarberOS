# Desactivación de profesionales — diagnóstico y verificación local

## Diagnóstico

La baja lógica ya existe: BarberosPanel confirma y llama al cliente `desactivarBarbero`, que envía DELETE /api/barbers/:id. El controlador devuelve 204; el servicio solo cambia active a false, bajo lock de perfil y comprobación de reservas. No hay eliminación física.

No se reprodujo un fallo del endpoint ni falta de implementación. Se verificaron tres situaciones que pueden confundirse con imposibilidad de eliminar:

1. El filtro inicial es **Todos**: un perfil dado de baja sigue ahí marcado Inactivo para conservar historial. **Activos** lo oculta; **Inactivos** permite localizarlo y reactivarlo. No se cambió este comportamiento.
2. Mientras está abierto un formulario de perfil o asignación de servicios, las acciones de estado están deshabilitadas. Después de crear un perfil se abre automáticamente la asignación de servicios. Hay que terminar o cerrar ese formulario antes de darlo de baja.
3. Reservas RESERVED cuyo fin aún no pasó (futuras o en curso) impiden desactivar: HTTP 409 TURNOS_AFECTADOS. No debe forzarse la baja. ADMIN revisa la agenda y resuelve esas reservas por el flujo existente; las futuras pueden cancelarse conforme a sus reglas y las finalizadas gestionarse con sus estados permitidos. Esta tarea no canceló ninguna reserva.

Sin el mensaje HTTP y estado del panel del compañero no se puede determinar cuál de esas situaciones ocurrió en su caso. No se atribuye a un error de datos de producción.

## Cambio mínimo

`Frontend/src/components/panel/BarberosPanel.tsx`: botón explícito **Desactivar barbero** / **Activar barbero**, ayuda sobre Todos/Activos/Inactivos, explicación cuando un formulario abierto bloquea acciones, y orientación hacia agenda ante TURNOS_AFECTADOS. Se conserva la confirmación previa, Volver para cancelar, la recarga tras éxito y el manejo de errores. No se ocultan errores ni se muestra una baja optimista antes de recibir éxito.

No se modificó API, backend funcional, auth, disponibilidad, reservas, jornadas, Prisma o migraciones. La desactivación de perfil no deshabilita la cuenta del usuario; historial y relaciones se conservan. La reactivación usa el PATCH existente con active:true y mantiene la validación de cuenta elegible.

Respaldo previo: `%TEMP%/BarberOS-respaldo-baja-20261216-163459/`. Los cuatro archivos del commit Android 85771bc se compararon sin diferencias.

## Pruebas ejecutadas

- `Frontend/tests/barberos-baja.test.cjs`: 6 pruebas con React DOM, proveedor y panel reales, transporte HTTP simulado. Confirma baja y recarga a Inactivo, filtros, reactivación, cancelación sin solicitud, errores 409/403/500 sin falsa baja y bloqueo de acciones durante un formulario abierto.
- `Backend/tests/barber-deactivation.test.cjs`: 6 resultados Node (5 casos y contenedor), Express/rutas/controlador/servicio reales y Prisma en memoria. Comprueba 401/403 por rol, 409 por reservas pendientes sin escritura, 204 ADMIN, desaparición del catálogo y rechazo de disponibilidad para perfil inactivo, conservación del perfil administrativo y acceso a una reserva histórica, usuarios/relaciones/reservas intactos y reactivación con disponibilidad. La única mutación de perfil admitida por el mock es active; borrar físicamente el perfil hace fallar la prueba.
- Suite frontend completa: **135 aprobadas**, cero fallidas/omitidas, incluyendo 26 Android y 16 sesión.
- Backend auth-cookie + barber-onboarding + barber-deactivation: **21 aprobadas**, cero fallidas/omitidas. No sumar de nuevo los seis casos backend a ese total.
- Typecheck y build de ambos proyectos aprobados. Lint frontend aprobado, sin warnings. Backend no tiene script lint.

Comandos desde Frontend:

```powershell
node --test tests/barberos-baja.test.cjs
node --require ../Backend/tests/helpers/register-typescript.cjs --test tests/*.test.ts tests/*.test.cjs
$env:BARBEROS_API_URL='https://barberos-api-oese.onrender.com'
npm run typecheck
npm run lint
npm run build
```

Desde Backend:

```powershell
node --require ./tests/helpers/register-typescript.cjs --test --test-concurrency=1 tests/barber-deactivation.test.cjs tests/barber-onboarding.test.cjs tests/auth-cookie.test.cjs
npm run typecheck
npm run build
```

Las fixtures auth-memory sustituyen Prisma antes de importar la aplicación; no se conecta a PostgreSQL. El recorrido UI y el recorrido HTTP se verifican en suites separadas, no en un navegador contra una base real. No hubo pruebas de escritura ni capturas autenticadas de producción, seeds, migraciones, push o deploy. No se declara corregido un fallo de producción no reproducido: se verificó el mecanismo existente y se mejoró su claridad.

## Procedimiento ADMIN y publicación pendiente

Cerrar o terminar el formulario abierto → seleccionar profesional → Desactivar barbero → confirmar. Si termina bien, deja de aparecer en público y nuevas reservas; en administración permanece como Inactivo en Todos. Usar Activos si se quiere verlo desaparecer del listado actual. Ante TURNOS_AFECTADOS, revisar agenda y resolver las reservas incompatibles antes de reintentar.

La mejora de interfaz está solo en un commit local separado, posterior a 85771bc. No necesita nuevas variables, endpoints ni migraciones. Cualquier prueba de baja real, push o despliegue requiere autorización posterior. Para diagnosticar un fallo adicional, obtener el mensaje visible y método/ruta/estado/código HTTP, sin cookies ni credenciales.
