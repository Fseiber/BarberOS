# Neon — configuración segura, fase 8.3

Las conexiones reales están exclusivamente en
`%LOCALAPPDATA%\BarberOS\local-secrets\neon.env`, fuera del repositorio.
La carpeta tiene permisos NTFS restringidos al usuario actual y SYSTEM.
No se modificó `Backend/.env`: el desarrollo local conserva su configuración.
No copiar este archivo privado al repositorio, a logs ni a ejemplos.

## Separación de destinos

- `DATABASE_URL` del archivo privado: Neon pooled para el runtime.
- `DIRECT_DATABASE_URL` del archivo privado: Neon directa para Prisma CLI.
- Ambas conservan credenciales, endpoint, base y TLS; solo difiere el sufijo
  `-pooler` del hostname, siguiendo la convención documentada de Neon.
- El cliente Prisma existente consume `env.DATABASE_URL`; `prisma.config.ts`
  prioriza `DIRECT_DATABASE_URL`. No necesitan cambios para usar esas variables.
- El archivo privado no se carga automáticamente al iniciar el desarrollo local.
  Los comandos específicos Neon lo cargan solo para la operación elegida.

## Comandos desde Backend

`npm run db:neon:check` carga el archivo externo y comprueba ambas conexiones
mediante TLS con validación de certificado/hostname y transacciones READ ONLY.
Solo consulta identidad, versión, permisos, catálogo, extensiones y tablas;
no muestra URLs, contraseñas ni nombres de base/usuario.

`npm run db:migrate:deploy` conserva su definición `prisma migrate deploy`.
Para Neon, cuando se autorice explícitamente la escritura, usar:

```text
npm run db:neon:migrate:deploy
```

Ese comando ejecuta la misma operación Prisma con las conexiones del archivo
privado y NODE_ENV=production, sin editar .env ni heredar su destino local.
Solo admite Neon, valida la pareja pooled/directa y omite logs del driver/CLI.
Si falla, revisar el estado antes de reintentar: una cadena de migraciones puede
haber aplicado pasos anteriores. No sustituye esta comprobación por un reset.
**No se ejecutó este comando en la fase 8.3.**

No ejecutar el comando genérico sin cargar explícitamente Neon: puede usar el
destino local de .env. No ejecutar migrate dev, db push, reset ni seeds para
esta preparación. La carga inicial y el deploy quedan para autorización posterior.
El seed demo sigue rechazando producción: su ejecución no forma parte de este paso.

## Comprobación realizada

Ambas conexiones respondieron a consultas de solo lectura. Se comprobó:

- Igual endpoint, base y usuario, tanto por configuración como por consultas.
- TLS validado en ambas conexiones.
- PostgreSQL 18 y ausencia de tablas en public.
- Permisos CREATE en la base y el esquema public.
- Disponibilidad de la extensión confiable btree_gist, del método GiST y de
  America/Argentina/Buenos_Aires. No se instaló ninguna extensión.

Las cuatro migraciones se revisaron estáticamente: usuarios/roles, servicios,
barberos/horarios y reservas. Sus UUID, enums, timestamps, decimales, índices,
claves foráneas y restricciones de rango/exclusión son compatibles con el destino.
Los UUID v7 los genera Prisma; no requieren una función UUID v7 del servidor.
La última migración incluye CREATE EXTENSION btree_gist; quedó sin ejecutar.
La validación definitiva del DDL solo ocurrirá al aplicar las migraciones con
autorización. Modelos e historial de migraciones permanecen intactos.

## Hallazgo de seguridad

El secreto fue eliminado de `.env.example`, que ahora contiene solo placeholders.
La auditoría comparó credenciales en memoria, sin imprimirlas. No encontró
coincidencias en el índice/staging. Sí encontró una en el historial local
alcanzable mediante refs/reflogs.

No encontró coincidencias en las referencias remotas locales. También consultó
las ramas y etiquetas actuales de origin con git ls-remote, sin fetch: la historia
disponible de ese destino remoto no mostró el secreto. Esto no demuestra que
nunca se haya publicado en una referencia eliminada, clon o copia anterior.
**Se recomienda rotar la contraseña en Neon antes de usarla en producción.**
La rotación no se realizó: cambiaría credenciales externas. Tras rotarla habrá
que actualizar el archivo privado; no pegar la conexión en .env.example.
No se borraron commits, blobs ni reflogs y no se alteró Git.

## Archivos y precauciones

- Saneado: `Backend/.env.example`.
- Modificado: `Backend/package.json` (comandos Neon y pruebas).
- Creados: `Backend/scripts/neon-config.ts`, `Backend/scripts/neon.ts`,
  `Backend/tests/neon-config.test.cjs` y esta guía.
- Sin dependencias nuevas ni cambios de funcionalidades del software.
- Respaldo de fuentes y ejemplo ya saneado en la carpeta privada, bajo
  `backup-fase8-3-*`; no se guardó una copia del ejemplo con el secreto expuesto.
- Los scripts nunca ejecutan migraciones al importarse ni durante el build:
  solo el entrypoint `neon.ts migrate` contiene la acción explícita de escritura.
- El destino local no fue conectado ni modificado y se comprobó que el archivo
  `.env` conserva exactamente su hash anterior.

Después de autorizar migraciones: aplicarlas a Neon, cargar los datos iniciales
mediante un proceso explícito y publicar Backend en Render y Frontend en Vercel.
Las variables de producción JWT/orígenes/proxies siguen documentadas en
[production-deploy.md](production-deploy.md). No se inició un despliegue.

Referencias: [Neon pooling](https://neon.com/docs/connect/connection-pooling),
[conexión y TLS](https://neon.com/docs/connect/connect-from-any-app),
[btree_gist](https://neon.com/docs/extensions/btree_gist).
