# Seed de demostración — fase 7.1

Implementado y probado con mocks. No se ejecutó sobre PostgreSQL ni se preparó
una base real. No incluye migraciones, resets, reservas ni creación de ADMIN.
El seed básico de roles (`prisma/seed.ts`) permanece intacto.

## Ejecución futura en una instalación aislada

Desde `Backend`, el comando explícito es `npm run db:seed:demo`.
Antes de usarlo, preparar por separado una base PostgreSQL local llamada
`barberos_demo`, con el esquema vigente y los roles básicos ya cargados **en esa
base aislada**. El comando no crea la base, no aplica migraciones y no ejecuta el
seed básico. Nunca usar la base actual `barberos` para esta preparación.

Configurar en el entorno local de la terminal:

- `NODE_ENV`: obligatoriamente `development` o `test`.
- `DEMO_DATABASE_URL`: conexión explícita a `barberos_demo` en `localhost`,
  `127.0.0.1` o `::1`. Solo protocolos PostgreSQL, sin query ni fragmento.
- Opcionalmente `DEMO_PASSWORD_FACU`, `DEMO_PASSWORD_MATI`,
  `DEMO_PASSWORD_GUSTAVO`, `DEMO_PASSWORD_GABRIEL`: al menos 12 caracteres y hasta 72 bytes
  UTF-8 y no únicamente espacios. Usar valores seguros y distintos.

No hay fallback a `DATABASE_URL`, no se carga `.env`, no se consulta AppData.
Tampoco se admite producción en `APP_ENV`, `ENVIRONMENT`, `VERCEL_ENV` o
`RAILWAY_ENVIRONMENT_NAME`. Estas barreras dependen de declarar correctamente
el entorno; no sustituyen el aislamiento y los permisos de PostgreSQL.
Usar un usuario de base dedicado que solo tenga acceso a la demo.

No poner secretos en comandos que queden en el historial, archivos versionados
ni ejemplos. Inyectarlos mediante el mecanismo local seguro elegido y quitar
las variables de la sesión después de usarlas.

Sin una contraseña local se generan 32 bytes criptográficos por cuenta y se
almacena solo Bcrypt (coste 12). No se muestran, guardan ni devuelven contraseñas; las
generadas se descartan y no permiten un login conocido. Para probar login,
aportar las cuatro variables **antes de la primera carga**. Volver a ejecutar
el seed no cambia contraseñas: si ya se creó la cuenta, usar el mecanismo
administrativo existente para gestionar sus credenciales.

## Datos y preservación

| Servicio | Precio ARS | Minutos |
|---|---:|---:|
| Corte clásico | 10000 | 30 |
| Barba | 6000 | 20 |
| Perfilado de cejas | 3000 | 10 |
| Combo completo | 17000 | 60 |

Facu, Mati, Gustavo y Gabriel: rol BARBER, apellido técnico `Demo`, perfiles
activos, cuatro servicios cada uno. Emails reservados:
`facu@demo.barberos.invalid`, `mati@demo.barberos.invalid`,
`gustavo@demo.barberos.invalid`, `gabriel@demo.barberos.invalid`.
Cada perfil recibe 12 intervalos ISO (lunes=1 a sábado=6), 09:00–13:00 y
16:00–21:00, en minutos locales. Domingo sin intervalos.

Los UUID estables identifican los registros aunque se editen nombres/emails.
Solo se crean servicios y cuentas ausentes; no hay updates, deletes ni
reactivaciones. Una cuenta existente se omite entera, incluidos perfil,
asignaciones y horarios: se preservan ediciones y relaciones eliminadas.
Un servicio existente se conserva con su precio, nombre y estado actuales.
Por eso la segunda ejecución no restablece necesariamente la demo original.
Los UUID son identidades reservadas de esta demo, no una prueba de propiedad.
Una eliminación física de un servicio o cuenta permite que vuelva a crearse;
para conservar bajas, usar las bajas lógicas de la aplicación.

Un nombre/email ocupado por otro ID cancela toda la transacción, sin adoptar
ese registro. Un conflicto de perfil o de concurrencia también provoca rollback.
La transacción Serializable incluye toda la carga; ante un conflicto concurrente,
reintentar el comando explícitamente. No se modifica el rol BARBER ni ningún
otro rol; si falta BARBER, se rechaza la carga.

## Verificación sin base

```text
npm run test:seed:demo
npm run typecheck
npm run build
```

Las pruebas usan un mock transaccional en memoria sin cliente Prisma ni acceso
a PostgreSQL. Cubren datos, doble ejecución, preservación, colisiones con rollback,
rol faltante, barreras de entorno/conexión, generación y hash de credenciales,
y rechazo de la CLI en producción sin filtrar secretos. Las garantías SQL reales
de aislamiento y rollback requieren validación futura en una base descartable;
no se hicieron escrituras reales en esta fase.
