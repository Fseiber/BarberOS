// Tipos de las respuestas reales del backend Express (Backend/src/modules/*).
// Los importes llegan como texto decimal ("1000.00") y las fechas como texto ISO 8601.

export type Paginacion = {
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
};

export type RespuestaDatos<T> = { datos: T };
export type RespuestaPaginada<T> = { datos: T[]; paginacion: Paginacion };

export type FiltrosPaginacion = { pagina?: number; limite?: number };

/** Cuerpo de error común: { error: { codigo, mensaje, detalles? } }. */
export type DetalleErrorApi = { campo: string; mensaje: string };
export type CuerpoErrorApi = {
  error: { codigo: string; mensaje: string; detalles?: DetalleErrorApi[] };
};

// ---------- Servicios ----------

/** GET /api/services y GET /api/services/:id */
export type Servicio = {
  id: string;
  name: string;
  description: string | null;
  price: string;
  durationMin: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

/** POST /api/services y PATCH /api/services/:id: precio decimal exacto como texto. */
export type DatosServicio = {
  name: string;
  description: string | null;
  price: string;
  durationMin: number;
};

/** GET /api/barbers/:id/services */
export type ServicioDeBarbero = Pick<Servicio, "id" | "name" | "description" | "price" | "durationMin">;

// ---------- Barberos ----------

/** GET /api/barbers y GET /api/barbers/:id (vista pública) */
export type Barbero = {
  id: string;
  displayName: string;
  bio: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

// ---------- Disponibilidad ----------

export type HorarioDisponible = {
  startsAt: string;
  endsAt: string;
  barberId: string;
  barberName: string;
};

/** GET /api/appointments/availability */
export type Disponibilidad = {
  date: string;
  timeZone: string;
  quoteVersion: string;
  totalDurationMin: number;
  totalPrice: string;
  services: Pick<Servicio, "id" | "name" | "price" | "durationMin">[];
  slotStepMin: number;
  considersAppointments: boolean;
  slots: HorarioDisponible[];
};

export type ConsultaDisponibilidad = {
  /** Fecha local AAAA-MM-DD, entre hoy y 7 días. */
  date: string;
  /** Entre 1 y 5 servicios, sin repetir. */
  serviceIds: string[];
  barberId?: string;
};

// ---------- Turnos ----------

export type EstadoTurno = "RESERVED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export type ServicioDeTurno = {
  serviceId: string;
  name: string;
  price: string;
  durationMin: number;
  position: number;
};

/** Vista pública: el teléfono llega enmascarado ("***1234"). */
export type TurnoPublico = {
  id: string;
  clientName: string;
  clientPhone: string;
  barber: { id: string; displayName: string };
  startsAt: string;
  endsAt: string;
  status: EstadoTurno;
  totalDurationMin: number;
  totalPrice: string;
  services: ServicioDeTurno[];
  createdAt: string;
  cancelledAt: string | null;
};

/** Vista interna (ADMIN / BARBER): teléfono completo y notas. */
export type TurnoInterno = TurnoPublico & {
  notes: string | null;
  createdByUserId: string | null;
};

/** Cuerpo de POST /api/public/appointments */
export type DatosNuevaReserva = {
  serviceIds: string[];
  /** null = cualquier barbero disponible. */
  barberId: string | null;
  /** ISO 8601 con zona, sin segundos (usar el startsAt del horario elegido). */
  startsAt: string;
  quoteVersion: string;
  clientName: string;
  /** Formato internacional: +54 9 11 1234 5678 */
  clientPhone: string;
  notes?: string | null;
};

/** Respuesta de POST /api/public/appointments (201 nueva, 200 reintento). */
export type ResultadoReserva = {
  appointment: TurnoPublico;
  /** Secreto para consultar o cancelar la reserva (cabecera X-Appointment-Token). */
  managementToken: string;
  managementExpiresAt: string;
  replayed: boolean;
};

export type FiltrosTurnos = FiltrosPaginacion & {
  /** Usar date, o from/to (máximo 31 fechas). Sin filtros: hoy. */
  date?: string;
  from?: string;
  to?: string;
  barberId?: string;
  status?: EstadoTurno;
};

// ---------- Autenticación ----------

export type Rol = "ADMIN" | "BARBER" | "CLIENT";

/** GET /api/auth/me y campo usuario del login */
export type Usuario = {
  id: string;
  name: string;
  surname: string;
  email: string;
  phone: string | null;
  enabled: boolean;
  roleId: string;
  role: { id: string; name: Rol };
};

/** Login/registro: el JWT viaja solo en Set-Cookie httpOnly. */
export type Sesion = {
  expiresIn: number;
  usuario: Usuario;
};

// ---------- Administración de barberos y horarios (solo ADMIN) ----------

/** GET /api/barbers/admin: incluye perfiles inactivos. */
export type BarberoAdmin = Barbero & { userId: string; scheduleVersion: number };

/** GET /api/users: identidad, rol y asociación, sin credenciales. */
export type UsuarioAdmin = Usuario & { barberProfile: { id: string } | null; createdAt: string; updatedAt: string };
export type DatosCuentaBarbero = { name: string; surname: string; email: string; password: string };

/** POST /api/barbers */
export type DatosCrearBarbero = { userId: string; displayName: string; bio: string | null };

/** PATCH /api/barbers/:id (al menos un campo). */
export type DatosEditarBarbero = { displayName?: string; bio?: string | null; active?: boolean };

/** 1 = lunes … 7 = domingo. Horas locales HH:MM; end admite 24:00. */
export type IntervaloSemanal = { weekday: number; start: string; end: string };

export type TipoBloqueo = "BREAK" | "TIME_OFF" | "UNAVAILABLE";

export type BloqueoAgenda = {
  id: string;
  barberId: string;
  startsAt: string;
  endsAt: string;
  kind: TipoBloqueo;
  reason: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

/** GET /api/barbers/:id/schedule (rango de hasta 31 fechas). */
export type AgendaBarbero = {
  barberId: string;
  timeZone: string;
  version: number;
  from: string;
  to: string;
  intervals: IntervaloSemanal[];
  blocks: BloqueoAgenda[];
};

/** POST /api/barbers/:id/blocks: día completo (date) o rango con zona horaria. */
export type DatosBloqueo = ({ date: string } | { startsAt: string; endsAt: string }) & {
  kind: TipoBloqueo;
  reason: string | null;
};
