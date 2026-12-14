# Carga inicial Neon — fase 8.4

Ejecutada exclusivamente en la base Neon previamente migrada, mediante la autorización
explícita del usuario para esta fase. No se conectó a PostgreSQL local, no hubo Git ni deploy.
Se respaldaron las fuentes antes de editarlas en la carpeta privada `backup-fase8-4-*`.

## Resultado verificado

| Dato | Cantidad |
|---|---:|
| Roles ADMIN, BARBER, CLIENT | 3 |
| Servicios activos | 4 |
| Barberos activos con cuenta BARBER propia | 4 |
| Asignaciones activas | 16 |
| Intervalos activos | 48 |
| ADMIN habilitado | 1 |
| Reservas | 0 |

Servicios: Corte clásico 10000/30 min, Barba 6000/20 min, Perfilado de cejas 3000/10 min,
Combo completo 17000/60 min. Facu, Mati, Gustavo y Gabriel ofrecen los cuatro servicios.
Lunes a sábado: 09:00–13:00 y 16:00–21:00. Domingo cerrado.

La segunda ejecución creó cero servicios, barberos o administradores y no modificó ninguna
fila de las diez tablas de aplicación: se compararon hashes de sus contenidos completos.
Se comprobaron ambas conexiones y las cuatro migraciones, incluidos sus checksums.
El `.env` local, esquema Prisma y archivos de migración conservaron sus hashes anteriores.

Disponibilidad: consultas READ ONLY de datos activos y el calculador de slots existente,
sin alterar disponibilidad ni invocar creaciones. Para el 15/12/2026 cada uno de los cuatro
barberos tiene 34 slots para Corte clásico, 34 para Barba, 36 para Cejas y 30 para Combo.
No hay bloqueos ni reservas. Todas las cuentas nuevas usan Bcrypt coste 12 y se comprobó
que sus contraseñas privadas verifican contra el hash almacenado, sin emitir JWT.

## Credenciales y autorización

Guardadas exclusivamente en:

```text
%LOCALAPPDATA%\BarberOS\local-secrets\neon-demo-credentials.json
```

Contiene las cuentas de demostración y sus contraseñas generadas criptográficamente.
No se imprimieron, incluyeron en argumentos ni copiaron al repositorio. La carpeta y los
archivos tienen acceso restringido al usuario actual y SYSTEM. Las direcciones usan el
dominio reservado `demo.barberos.invalid`: sirven como identificadores de login y no para
recibir correo. El administrador tiene cuenta separada y no tiene perfil de barbero.

La autorización externa `neon-initial-data-authorization.json` fija la finalidad de fase 8.4
y el fingerprint del endpoint/base/usuario previamente migrados. No contiene contraseñas.
Cambiar `neon.env` a otro destino impide esta carga aunque el destino también sea Neon.
Se exige además una confirmación interna específica de la fase y se valida TLS, identidad
real de la conexión y las cuatro migraciones antes de escribir.

El comando `npm run db:seed:demo` conserva su bloqueo de producción y restricción local a
`barberos_demo`. La excepción no se habilita solo con variables de entorno ni afecta el
seed básico de roles. Para la base Neon autorizada existe el comando explícito:

```text
npm run db:neon:seed:initial
```

Se ejecutó dos veces durante esta fase. Reutiliza las credenciales privadas sin rotarlas ni
sobrescribir cuentas. Una autorización incorrecta, rol/email/servicio ajeno o ADMIN con otras
credenciales cancela la operación. Servicios y cuentas existentes se preservan de acuerdo
con la lógica anterior del seed; no se restauran ediciones o bajas de relaciones.

Toda la carga ocurre en una transacción Serializable: roles con creación idempotente sin
sobrescribir descripciones, seed demo existente y bootstrap ADMIN existente con su bloqueo
consultivo y validaciones. El bootstrap recibió una dependencia opcional de conexión para
usar la transacción Neon sin importar la conexión local; el comando administrativo normal
conserva su conexión por defecto y entrada interactiva oculta.

No hay cambios en reservas, autenticación de sesiones, permisos, disponibilidad o modelos.
No se ejecutaron migraciones, resets, borrados ni creación de reservas.

## Archivos

Modificados: `scripts/demo-seed.ts`, `src/modules/auth/admin-bootstrap.service.ts`, `package.json`.
Creados: `scripts/neon-demo-authorization.ts`, `scripts/neon-initial-data.ts`,
`scripts/seed-neon-initial.ts`, `tests/neon-initial-data.test.cjs` y esta guía.
Sin dependencias nuevas. Los secretos y estados de verificación permanecen fuera del repo.

Pruebas: mocks de carga completa, repetición, rollback y autorización por destino; regresión
del seed original; typecheck/build del backend. La verificación real se limitó a las escrituras
iniciales autorizadas y consultas READ ONLY posteriores. No se ejecutaron suites de integración
que escriban datos ficticios adicionales. La publicación online sigue pendiente.
