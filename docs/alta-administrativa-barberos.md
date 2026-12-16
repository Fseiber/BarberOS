# Alta administrativa de barberos

## Archivos de la corrección

Modificados:

- `Backend/src/modules/users/users.service.ts`
- `Backend/src/modules/users/users.controller.ts`
- `Backend/src/modules/users/users.routes.ts`
- `Frontend/src/types/api.ts`
- `Frontend/src/lib/api.ts`
- `Frontend/src/lib/barberos-panel.ts`
- `Frontend/src/components/panel/FormularioBarbero.tsx`
- `Frontend/src/components/panel/BarberosPanel.tsx`
- `Frontend/src/components/panel/HorariosPanel.tsx`
- `Frontend/tests/barberos-horarios.test.ts`

Creados:

- `Frontend/src/components/panel/FormularioCuentaBarbero.tsx`
- `Backend/tests/barber-onboarding.test.cjs`
- `Backend/tests/helpers/register-typescript.cjs`
- `docs/alta-administrativa-barberos.md`

## Recorrido del ADMIN

1. Entrar a **Panel → Barberos → Nuevo barbero**.
2. Elegir una cuenta BARBER habilitada sin perfil, o pulsar **Crear nueva cuenta BARBER**.
3. Para crearla, completar nombre, apellido, correo individual y contraseña única. Usar un gestor de contraseñas para generar y compartir el acceso por un canal privado. La contraseña debe tener al menos 12 caracteres y no superar 72 bytes UTF-8; no se vuelve a mostrar ni se almacena en el navegador.
4. La nueva cuenta queda seleccionada. Completar nombre visible y biografía opcional, y pulsar **Crear perfil**.
5. Se abre la asignación de servicios del perfil: marcar los que ofrece y guardar.
6. Pulsar **Configurar horarios del barbero**, seleccionarlo y agregar sus intervalos semanales. Por ejemplo, dos intervalos por día: `09:00–13:00` y `16:00–21:00`. Dejar sin intervalos los días cerrados y pulsar **Guardar horario**.
7. Verificar su disponibilidad pública dentro de la ventana de siete días. Solo aparecen horarios futuros donde caben los servicios elegidos, sin bloqueos ni reservas superpuestas.
8. El profesional inicia sesión con su cuenta y consulta su agenda. No puede administrar usuarios, perfiles, servicios ni horarios.

El registro público continúa creando exclusivamente CLIENT. Una cuenta CLIENT existente no se convierte en BARBER desde este flujo. Los permisos existentes del backend se mantienen, incluida su compatibilidad con perfiles asociados a ADMIN; el selector de esta nueva alta ofrece únicamente BARBER.

## Contratos y recuperación de errores

- `GET /api/users/roles`: catálogo de identificadores reales de roles, protegido por autenticación y rol ADMIN. Se registra antes de la ruta `/:id`.
- `POST /api/users`: endpoint administrativo existente. El formulario resuelve el identificador de BARBER y no ofrece un selector de rol.
- Las respuestas administrativas de usuarios incorporan `role` y `barberProfile` (identificador o `null`); nunca incluyen contraseña ni hash.
- El selector exige cuenta habilitada, rol BARBER y ausencia de perfil, incluso si el perfil asociado está inactivo. El backend conserva la comprobación final y la unicidad.
- Cuenta y perfil son dos operaciones explícitas. Si falla la segunda, se conserva la cuenta seleccionada y se reintenta únicamente la vinculación. No se promete una transacción conjunta ni se elimina la cuenta automáticamente.
- Ante un error de red durante el alta de cuenta, comprobar **Actualizar cuentas** antes de reintentar. Un correo duplicado recibe 409. No hay reintentos automáticos de escrituras.
- Horarios: formato exacto `HH:MM`, inicio menor que fin, sin superposición y hasta 56 intervalos. Los ejemplos de los campos no son horas precargadas. `24:00` solo se admite como fin.
- `AGENDA_DESACTUALIZADA`: recargar la agenda antes de volver a guardar; se descartan cambios no guardados. `TURNOS_AFECTADOS`: la nueva semana dejaría reservas pendientes fuera del horario. Las reglas existentes permanecen intactas.

## Verificación local de esta corrección

No se utilizaron conexiones PostgreSQL, migraciones, seeds ni datos de producción. El servidor de pruebas escucha únicamente en loopback y utiliza un reemplazo de Prisma en memoria que rechaza operaciones no simuladas.

Resultados:

| Verificación | Resultado |
| --- | --- |
| Contratos y validaciones del frontend, selección de cuentas, rol BARBER, errores y horarios | 15 pruebas aprobadas con fetch simulado |
| Autenticación HTTP, cookies Secure/HttpOnly/SameSite, CSRF, permisos, registro CLIENT y hashes anteriores; reglas unitarias de horarios | 26 pruebas aprobadas, contando los grupos de Node |
| Recorrido administrativo HTTP: cuenta, perfil, rechazo de CLIENT, unicidad, servicios, horarios, disponibilidad y agenda propia | 5 pruebas aprobadas, contando el grupo de Node |
| Backend typecheck y build | Aprobados |
| Frontend typecheck, lint y build de producción | Aprobados |

El intento con `tsx` no ejecutó las pruebas: falló con `uv_os_get_passwd returned ENOMEM`. Las suites anteriores sí se ejecutaron posteriormente mediante el cargador alternativo de TypeScript de pruebas. Este cargador no sustituye el typecheck ni forma parte del arranque de la aplicación.

Comandos alternativos, desde la raíz, con las dependencias de ambos proyectos ya instaladas:

```powershell
node --require ./Backend/tests/helpers/register-typescript.cjs --test ./Frontend/tests/barberos-horarios.test.ts
node --require ./Backend/tests/helpers/register-typescript.cjs --test ./Backend/tests/barber-onboarding.test.cjs ./Backend/tests/schedules.test.cjs ./Backend/tests/auth-cookie.test.cjs
```

Para typegen y build del frontend se proporcionó `BARBEROS_API_URL` únicamente en el entorno del proceso, con el origen público real del backend. El primer intento de typegen sin esa variable falló claramente, como exige la configuración de producción; la repetición con la variable fue aprobada. No se modificó ningún archivo de entorno.

Estas verificaciones no equivalen a una prueba interactiva del formulario desplegado. La comprobación visual del recorrido publicado queda pendiente hasta autorizar su publicación.

## Publicación posterior

1. Revisar y publicar manualmente los cambios de código y las pruebas.
2. Desplegar primero el backend: el frontend nuevo necesita el catálogo de roles y los metadatos de asociación de usuarios.
3. Desplegar después el frontend.
4. No hacen falta cambios de Prisma, migraciones, seeds ni nuevas variables de entorno.
5. Validar el recorrido con una cuenta de prueba únicamente cuando se autoricen las escrituras correspondientes.

En esta intervención no se ejecutaron Git, despliegues ni operaciones sobre Neon/PostgreSQL.
