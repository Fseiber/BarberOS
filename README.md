# BarberOS

**Sistema de gestión y reserva de turnos para barberías.**

BarberOS es una aplicación web full stack que permite a los clientes reservar turnos en línea y a los administradores gestionar profesionales, servicios, horarios y reservas desde un panel centralizado.

El proyecto fue desarrollado como trabajo grupal de bootcamp, utilizando una arquitectura con frontend y backend independientes.

## Tecnologías utilizadas

| Componente | Tecnología |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Estilos | Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript |
| Validaciones | Zod 4 |
| Base de datos | PostgreSQL |
| ORM | Prisma 7 con `@prisma/adapter-pg` |
| Autenticación | JWT |
| Seguridad | Argon2id, autorización por roles |
| Pruebas | Node.js Test Runner y pruebas HTTP |

## Funcionalidades

### Sitio público

- Página principal con información de la barbería.
- Catálogo de servicios con precios y duraciones.
- Presentación de los profesionales.
- Reservas en línea sin necesidad de crear una cuenta.
- Selección de uno o varios servicios.
- Selección de un profesional específico o cualquiera disponible.
- Consulta de fechas y horarios disponibles.
- Validación de disponibilidad en tiempo real.
- Confirmación de reservas con protección contra duplicados.
- Consulta y cancelación mediante un token privado.
- Interfaz adaptable a dispositivos móviles.

### Panel administrativo — ADMIN

- Inicio de sesión con JWT.
- Agenda semanal de turnos.
- Filtros por fecha, estado y profesional.
- Creación manual de reservas.
- Consulta, cancelación y actualización del estado de turnos.
- Administración de servicios: crear, editar, desactivar y reactivar.
- Administración de profesionales y asignación de servicios.
- Configuración de horarios semanales.
- Gestión de días y franjas horarias bloqueadas.
- Administración de usuarios mediante la API.

### Panel de profesionales — BARBER

- Inicio de sesión individual.
- Agenda personal de turnos.
- Consulta del detalle de las reservas asignadas.
- Actualización de estados según las reglas del backend.
- Restricción de acceso a funciones administrativas.

## Reglas de negocio

- Las reservas están sujetas a la disponibilidad del profesional.
- Los horarios se calculan utilizando `America/Argentina/Buenos_Aires`.
- Las reservas públicas se realizan dentro de la ventana de fechas habilitada por la API.
- Se impiden reservas superpuestas para un mismo profesional.
- La creación de reservas utiliza claves de idempotencia.
- El combo completo no puede seleccionarse junto con sus servicios componentes.
- La cancelación y actualización de estados respetan las restricciones del backend.
- Los servicios y profesionales se desactivan lógicamente, conservando sus registros históricos.
- Los permisos son validados en el backend.

## Estructura del proyecto

```text
BarberOS/
├── Backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/
│   │   ├── modules/
│   │   │   ├── appointments/
│   │   │   ├── auth/
│   │   │   ├── barbers/
│   │   │   ├── schedules/
│   │   │   ├── services/
│   │   │   └── users/
│   │   ├── shared/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── Frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── config/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── types/
│   ├── tests/
│   └── package.json
├── .gitignore
├── LICENSE
└── README.md
```

## Requisitos

- Node.js 20.19 o superior, compatible con las dependencias instaladas.
- npm.
- PostgreSQL.
- Git.

## Instalación

Clonar el repositorio:

```bash
git clone https://github.com/Fseiber/BarberOS.git
cd BarberOS
```

### 1. Configurar el backend

Ingresar a la carpeta:

```bash
cd Backend
npm install
```

Crear el archivo `.env` a partir de `.env.example`.

Ejemplo de configuración:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL=postgresql://USUARIO:CONTRASENA@localhost:5432/barberos?schema=public
```

La autenticación JWT requiere además las variables correspondientes indicadas en `Backend/.env.example`.

Los valores anteriores son ilustrativos. Cada desarrollador debe utilizar su propia configuración local.

### 2. Configurar PostgreSQL

Crear una base de datos vacía llamada `barberos`.

Aplicar las migraciones existentes:

```bash
npm run db:migrate
```

Generar el cliente Prisma, si fuera necesario:

```bash
npm run db:generate
```

Ejecutar el seed:

```bash
npm run db:seed
```

El seed inicial configura los roles del sistema. No se debe asumir que crea automáticamente los servicios, barberos y horarios de demostración.

### 3. Iniciar el backend

```bash
npm run dev
```

La API estará disponible en:

`http://localhost:3000`

Verificar su funcionamiento:

```http
GET http://localhost:3000/api/health
```

### 4. Configurar el frontend

Abrir otra terminal desde la raíz del proyecto:

```bash
cd Frontend
npm install
```

Configurar la dirección del backend mediante la variable `BARBEROS_API_URL` si la instalación lo requiere.

Iniciar el frontend:

```bash
npm run dev
```

Por defecto, Next.js utiliza `http://localhost:3000`, pero ese puerto ya está ocupado por el backend. Para trabajar en el puerto 3001:

```bash
npm run dev -- -p 3001
```

Acceder a:

`http://localhost:3001`

El frontend utiliza un proxy para comunicarse con la API.

## Roles

| Rol | Permisos |
|---|---|
| ADMIN | Gestión de turnos, servicios, barberos, horarios y usuarios |
| BARBER | Consulta y gestión autorizada de sus propios turnos |
| CLIENT | Rol definido en el backend; la reserva pública no requiere iniciar sesión |

El primer administrador se puede crear mediante el mecanismo de inicialización administrativa incluido en el backend. Consultar `Backend/package.json` y `Backend/docs/auth-and-security.md` para conocer los comandos y requisitos de configuración.

## Endpoints principales

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servidor |
| POST | `/api/auth/login` | Iniciar sesión |
| GET | `/api/auth/me` | Consultar usuario autenticado |
| GET | `/api/services` | Consultar servicios |
| GET | `/api/barbers` | Consultar profesionales activos |
| GET | `/api/appointments/availability` | Consultar disponibilidad |
| POST | `/api/public/appointments` | Crear reserva pública |
| GET | `/api/public/appointments/:id` | Consultar una reserva con token |
| POST | `/api/public/appointments/:id/cancel` | Cancelar una reserva con token |
| GET | `/api/appointments/me` | Agenda del profesional |
| GET | `/api/appointments` | Agenda administrativa |
| POST | `/api/appointments` | Crear turno administrativo |

Los endpoints protegidos requieren autenticación y permisos según el rol.

## Pruebas

El proyecto incluye pruebas para:

- Autenticación y permisos.
- Servicios.
- Profesionales y horarios.
- Disponibilidad.
- Validación de combinaciones de servicios.
- Reservas e idempotencia.
- Reglas de agenda.
- Validaciones de formularios.

Antes de ejecutar pruebas de integración del backend, revisar su configuración: algunas escriben datos en PostgreSQL. Se recomienda utilizar una base de pruebas independiente.

## Consideraciones importantes

- El repositorio contiene el código fuente, no la base de datos local.
- Los servicios, profesionales, horarios y cuentas de demostración deben configurarse en cada instalación.
- No se deben subir archivos `.env` con credenciales reales.
- Las contraseñas y tokens JWT deben mantenerse fuera del repositorio.
- Para utilizar el sistema en producción se requiere configurar un entorno seguro, una base de datos accesible y las variables correspondientes.

## Estado del proyecto

**MVP funcional desarrollado y probado localmente.**

El sistema cuenta con reservas públicas, gestión de profesionales, administración de servicios, agenda semanal y creación manual de turnos.

## Licencia

Consultar el archivo `LICENSE` incluido en el repositorio.