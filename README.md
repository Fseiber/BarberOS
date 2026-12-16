# BarberOS

Aplicación full stack para gestionar una barbería y reservar turnos online. Centraliza servicios, profesionales, disponibilidad y agenda, con permisos ADMIN, BARBER y CLIENT.

## Aplicación publicada

- [Frontend — Vercel](https://barberos-web-alpha.vercel.app)
- [Backend — Render](https://barberos-api-oese.onrender.com)
- [Health de la API](https://barberos-api-oese.onrender.com/api/health)
- [Repositorio — Fseiber/BarberOS](https://github.com/Fseiber/BarberOS)

Frontend y health respondieron HTTP 200 en la revisión del 15/12/2026; el health informó `db: connected`. La raíz del backend no es una página web: la API está bajo `/api`. Un servicio gratuito puede tardar en responder tras estar inactivo.

## Tecnologías y arquitectura

| Capa | Implementación |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript y Tailwind CSS 4; Vercel |
| Backend | Node.js 24, Express 5, TypeScript y Zod 4; Render |
| Base de datos | PostgreSQL en Neon, Prisma 7 y adaptador pg |
| Autenticación | Bcrypt para contraseñas nuevas; compatibilidad Argon2id; JWT en cookie HttpOnly |
| Pruebas | Node.js Test Runner, mocks y pruebas HTTP |

El navegador llama a `/api` en el dominio del frontend. Next.js reenvía las solicitudes al backend mediante `BARBEROS_API_URL`. Solo el backend accede a Neon: conexión pooled para ejecución y directa para Prisma CLI. No se entregan secretos de PostgreSQL o JWT al cliente.

## Funcionalidades y roles

- Catálogo público de servicios, precios, duraciones y profesionales; interfaz responsive.
- Reserva sin cuenta: selección de servicios, barbero específico o cualquiera disponible, fecha y horario.
- Disponibilidad calculada a partir de jornadas, bloqueos, duración y reservas existentes.
- Confirmación idempotente, protección de solapamientos y consulta/cancelación mediante acceso privado.
- Registro público CLIENT, login, consulta de sesión y logout.

| Rol | Funcionalidades |
|---|---|
| ADMIN | Agenda semanal y filtros, reservas manuales y estados, servicios, profesionales, asignaciones, horarios y bloqueos; usuarios mediante API |
| BARBER | Agenda propia y operaciones autorizadas sobre sus turnos |
| CLIENT | Registro, login y página de cuenta; sin permisos administrativos |

El servidor impone CLIENT en el registro público. Reservar y registrarse son flujos independientes: CLIENT no tiene un historial personal de reservas. La administración de usuarios existe en la API; no hay un panel visual completo de usuarios.

## Reservas y cancelaciones

1. Elegir servicios, profesional y fecha; consultar horarios disponibles.
2. Completar datos y confirmar. El servidor recalcula precio y duración y guarda snapshots de los servicios.
3. La clave de idempotencia recupera la misma operación sin duplicarla; cambios incompatibles u horarios ocupados generan conflicto.
4. Consultar y cancelar antes del inicio mediante el acceso privado de esa reserva. La cancelación libera el horario.

Zona horaria: `America/Argentina/Buenos_Aires`. La ventana pública comprende hoy y los próximos siete días, con inicios futuros y pasos de 15 minutos. Hasta cinco servicios distintos; Combo completo es exclusivo respecto de Corte clásico, Barba y Perfilado de cejas. Estados: `RESERVED`, `COMPLETED`, `CANCELLED` y `NO_SHOW`.

El token de gestión de reserva es distinto del JWT. Se guarda en `sessionStorage` de la pestaña; al perderlo no existe recuperación pública general. Usuarios, servicios y profesionales tienen bajas lógicas. No hay eliminación física pública de reservas.

## Instalación local

Requisitos: Node.js 24.x, npm y PostgreSQL con soporte para `btree_gist`. Descargar una copia del repositorio. Cada proyecto tiene su propio lockfile: no hay instalación npm en la raíz.

### Backend

Crear una base **nueva y aislada** llamada `barberos_demo` y un usuario dedicado. No utilizar la base existente `barberos` ni credenciales de producción para practicar estos pasos.

Desde la raíz, en PowerShell:

```powershell
cd Backend
Copy-Item .env.example .env
```

Completar `DATABASE_URL` con la conexión a esa base local. Generar `JWT_SECRET` de 32–64 bytes aleatorios en base64. Este comando genera 48 bytes y los escribe en el `.env` local sin imprimirlos:

```powershell
node -e "const fs=require('node:fs'),{randomBytes}=require('node:crypto');const p='.env';fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/^JWT_SECRET=.*$/m,'JWT_SECRET='+randomBytes(48).toString('base64')))"
```

Después de verificar el destino local:

```powershell
npm ci
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

Estos comandos **escriben en la base local nueva**: aplican cuatro migraciones existentes y cargan únicamente roles. No ejecutarlos sobre Neon sin autorización específica. `npm ci` genera Prisma, sin migrar. API local: `http://127.0.0.1:3000`.

Para cargar catálogo, cuatro barberos y horarios existe `npm run db:seed:demo`: exige `DEMO_DATABASE_URL` local explícita, no lee `.env`, no crea ADMIN ni reservas. Consultar [restricciones y credenciales del seed demo](Backend/docs/demo-seed.md). No colocar secretos en comandos que queden en el historial.

El primer ADMIN local se crea con `npm run admin:create` en una terminal interactiva, con la base local configurada; solicita contraseña enmascarada. No hay credenciales predeterminadas. Proveer accesos de evaluación por un canal privado.

### Frontend

En otra terminal desde la raíz:

```powershell
cd Frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

El ejemplo utiliza `BARBEROS_API_URL=http://127.0.0.1:3000`. Abrir `http://127.0.0.1:3001`; el script ya configura ese puerto. Mantener el mismo hostname durante la sesión local.

## Variables de entorno

Los ejemplos versionados contienen valores ficticios. No publicar `.env` reales ni secretos.

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Backend: PostgreSQL runtime; Neon pooled con TLS en producción |
| `DIRECT_DATABASE_URL` | Prisma CLI: Neon directa con TLS, obligatoria para CLI en producción; opcional localmente, omitir si no se usa |
| `JWT_SECRET` | Backend: secreto exclusivo por entorno, 32–64 bytes aleatorios en base64 |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Defaults: `barberos-api`, `barberos-admin` |
| `NODE_ENV`, `PORT` | Desarrollo local; producción y puerto inyectado por Render |
| `NODE_VERSION` | Render: `24` |
| `AUTH_ALLOWED_ORIGINS` | Orígenes exactos; producción `https://barberos-web-alpha.vercel.app`, sin barra final |
| `TRUST_PROXY_MODE` | `socket` en esta instalación Render; `cidr` exige rangos verificados |
| `TRUST_PROXY_CIDRS` | Omitido/vacío en socket; nunca rangos inventados ni confianza global |
| `BARBEROS_API_URL` | Solo servidor Next: local `http://127.0.0.1:3000`; producción `https://barberos-api-oese.onrender.com`, sin `/api` |

Ver [ejemplo backend](Backend/.env.example), [ejemplo frontend](Frontend/.env.example) y [guía técnica de producción](Backend/docs/production-deploy.md). Esa guía conserva registros históricos; consultar el [resultado actual y alcance](docs/pruebas-produccion.md).

Vercel: raíz `Frontend`, preset Next.js, instalación `npm ci`, build `npm run build`. Render: raíz `Backend`, build `npm ci --include=dev && npm run build`, inicio `npm start`, health `/api/health`, una instancia. La conexión directa debe estar disponible durante la generación Prisma del build. Migraciones y seeds son operaciones explícitas: no se ejecutan al construir ni iniciar.

## Seguridad

- Bcrypt coste 12 para contraseñas nuevas; verificación de hashes existentes Argon2id.
- JWT de 15 minutos en cookie HttpOnly, Secure, SameSite=Lax, Path=/ y sin Domain en producción. No se devuelve en JSON ni se guarda en almacenamiento JavaScript.
- Sesión, estado del usuario y roles validados en backend; panel protegido.
- CSRF mediante origen autorizado y `X-BarberOS-CSRF: 1` en autenticación y escrituras autenticadas.
- Rate limits activos. En modo socket se ignoran cabeceras de IP falsificables; visitantes detrás de Render pueden compartir cuota. Contadores en memoria para una instancia.
- Logout elimina la cookie; una copia previa del JWT sigue válida hasta expirar. No hay revocación persistente ni refresh token.

## Pruebas

[Resultados, fechas y limitaciones](docs/pruebas-produccion.md): 97 pruebas backend con mocks y typecheck/build aprobados tras la corrección socket. En fase 8.2: 70 pruebas frontend, typecheck, lint y build aprobados. En producción se comprobaron lectura, registro/login/logout, permisos, CSRF y una reserva idempotente cancelada. Son resultados registrados previamente: esta revisión documental no repitió escrituras ni builds.

Comandos disponibles desde cada proyecto:

```text
Backend:  npm run typecheck
          npm run build
          npm run test:production
          npm run test:auth
Frontend: npm run typecheck
          npm run lint
          npm run build
```

Typecheck/build frontend requieren `BARBEROS_API_URL` HTTPS explícita, por la validación de producción de Next.js. Las suites `*.integration.test.cjs` pueden escribir datos: no ejecutarlas sobre producción.

## Organización y entrega

```text
Backend/      API, Prisma, migraciones, scripts, tests y documentación técnica
Frontend/     Next.js, componentes, estilos, recursos y tests
docs/         Matriz de requisitos, resultados y guion de exposición
README.md     Inicio y puesta en marcha
LICENSE       Licencia del repositorio
```

- [Requisitos del bootcamp y pendientes](docs/requisitos-bootcamp.md)
- [Guion de exposición — cinco minutos](docs/guion-exposicion.md)
- [Revisión final y pruebas](docs/pruebas-produccion.md)

Falta contrastar el adjunto completo de mínimos/rúbrica y confirmar la entrega en Crew Control/Academy. No se afirma aprobación ni que estén cargadas las 24 reservas de demostración propuestas.
