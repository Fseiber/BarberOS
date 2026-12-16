# Modelo de datos del MVP

Documentado el **16/12/2026**, después de implementar el MVP. Fuente normativa: [Backend/prisma/schema.prisma](../../Backend/prisma/schema.prisma); [versión publicada](https://github.com/Fseiber/BarberOS/blob/main/Backend/prisma/schema.prisma). Este documento no modifica el esquema ni las migraciones.

```mermaid
erDiagram
    Role ||--o{ User : asigna
    User ||--o| BarberProfile : tiene
    BarberProfile ||--o{ BarberService : ofrece
    Service ||--o{ BarberService : asignado
    BarberProfile ||--o{ WeeklyWorkInterval : trabaja
    BarberProfile ||--o{ ScheduleBlock : bloquea
    BarberProfile ||--o{ Appointment : atiende
    User o|--o{ Appointment : crea_opcionalmente
    Appointment ||--|{ AppointmentService : guarda_snapshot
    Service ||--o{ AppointmentService : referencia
    Appointment ||--o{ AppointmentAccessToken : permite_gestion
```

El diagrama resume las relaciones del dominio. Prisma representa la colección de snapshots sin mínimo de filas; la aplicación crea al menos uno por reserva válida. `createdByUserId` es opcional: identifica al usuario que crea una reserva interna y no convierte a CLIENT en propietario de las reservas públicas.

| Modelo / tabla | Datos relevantes para las pantallas |
|---|---|
| Role / roles | Nombre ADMIN, BARBER o CLIENT; relación con usuarios |
| User / users | Nombre, apellido, email, hash de contraseña, estado y rol |
| Service / services | Nombre, descripción, duración, precio y actividad |
| BarberProfile / barber_profiles | Cuenta única asociada, nombre visible, biografía, actividad y versión de horario |
| BarberService / barber_services | Profesional y servicio, relación única por pareja, actividad |
| WeeklyWorkInterval / weekly_work_intervals | Profesional, día semanal, inicio y fin en minutos, actividad |
| ScheduleBlock / schedule_blocks | Profesional, inicio/fin, tipo, motivo opcional y actividad |
| Appointment / appointments | Cliente/contacto, profesional, inicio/fin, duración/precio total, estado y usuario creador opcional |
| AppointmentService / appointment_services | Reserva, servicio, posición y snapshots de nombre/precio/duración |
| AppointmentAccessToken / appointment_access_tokens | Reserva, hash del token y expiración; nunca se publica el token real |

Estados de reserva: `RESERVED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`. Los valores sensibles no forman parte de esta evidencia. Las fechas de turnos se presentan en `America/Argentina/Buenos_Aires`.

Vínculo con las pantallas: catálogo usa servicios y asignaciones; disponibilidad combina intervalos, bloqueos y reservas; panel administra perfiles/servicios/horarios; detalle muestra snapshots; login y permisos utilizan usuarios y roles. Ver [wireframes y fuentes](README.md).
