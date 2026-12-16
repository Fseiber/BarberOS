import { obtenerUrlBackend } from "../../config/backend-url";
import type {
  AgendaBarbero,
  Barbero,
  BarberoAdmin,
  BloqueoAgenda,
  ConsultaDisponibilidad,
  CuerpoErrorApi,
  DatosBloqueo,
  DatosCrearBarbero,
  DatosEditarBarbero,
  DatosNuevaReserva,
  DatosServicio,
  DetalleErrorApi,
  Disponibilidad,
  EstadoTurno,
  FiltrosPaginacion,
  FiltrosTurnos,
  IntervaloSemanal,
  RespuestaDatos,
  RespuestaPaginada,
  ResultadoReserva,
  Servicio,
  ServicioDeBarbero,
  Sesion,
  TurnoInterno,
  TurnoPublico,
  Usuario,
  UsuarioAdmin,
  DatosCuentaBarbero,
} from "@/types/api";

// En el navegador se usa la ruta relativa /api, que Next.js reenvía a Express (ver next.config.ts).
// En el servidor de Next.js (componentes de servidor) no hay origen, así que se llama directo a Express.
function urlBase() {
  if (typeof window !== "undefined") return "";
  return obtenerUrlBackend({ NODE_ENV: process.env.NODE_ENV, BARBEROS_API_URL: process.env.BARBEROS_API_URL });
}

/** Error uniforme para cualquier fallo al hablar con la API. */
export class ErrorApi extends Error {
  constructor(
    /** Código HTTP; 0 si no hubo respuesta. */
    public readonly estado: number,
    /** Código del backend (HORARIO_OCUPADO, DATOS_INVALIDOS…) o uno local (SIN_CONEXION…). */
    public readonly codigo: string,
    mensaje: string,
    public readonly detalles: DetalleErrorApi[] = [],
  ) {
    super(mensaje);
    this.name = "ErrorApi";
  }
}

/** Convierte cualquier error capturado en ErrorApi. */
export function aErrorApi(error: unknown): ErrorApi {
  if (error instanceof ErrorApi) return error;
  if (error instanceof DOMException && error.name === "AbortError") {
    return new ErrorApi(0, "CANCELADA", "La consulta fue cancelada.");
  }
  return new ErrorApi(0, "SIN_CONEXION", "No pudimos conectarnos con el servidor. Revisá tu conexión e intentá de nuevo.");
}

function esCuerpoError(valor: unknown): valor is CuerpoErrorApi {
  if (!valor || typeof valor !== "object" || !("error" in valor)) return false;
  const error = (valor as { error: unknown }).error;
  return !!error && typeof error === "object"
    && typeof (error as { codigo?: unknown }).codigo === "string"
    && typeof (error as { mensaje?: unknown }).mensaje === "string";
}

type Consulta = Record<string, string | number | string[] | undefined | null>;

type OpcionesSolicitud = {
  metodo?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  consulta?: Consulta;
  cuerpo?: unknown;
  /** Compatibilidad de llamadas del panel; la autenticación usa exclusivamente cookie. */
  token?: string;
  cabeceras?: Record<string, string>;
  signal?: AbortSignal;
};

function armarUrl(ruta: string, consulta?: Consulta) {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(consulta ?? {})) {
    if (valor === undefined || valor === null || valor === "") continue;
    parametros.set(clave, Array.isArray(valor) ? valor.join(",") : String(valor));
  }
  const texto = parametros.toString();
  return `${urlBase()}/api${ruta}${texto ? `?${texto}` : ""}`;
}

async function solicitar<T>(ruta: string, opciones: OpcionesSolicitud = {}): Promise<T> {
  const { metodo = "GET", consulta, cuerpo, cabeceras, signal } = opciones;
  const headers: Record<string, string> = { Accept: "application/json", ...cabeceras };
  if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
  if (metodo !== "GET") headers["X-BarberOS-CSRF"] = "1";

  let respuesta: Response;
  try {
    respuesta = await fetch(armarUrl(ruta, consulta), {
      method: metodo,
      credentials: "same-origin",
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      cache: "no-store",
      signal,
    });
  } catch (error) {
    throw aErrorApi(error);
  }

  if (respuesta.status === 204) return undefined as T;

  let contenido: unknown = null;
  if (respuesta.headers.get("content-type")?.includes("application/json")) {
    try {
      contenido = await respuesta.json();
    } catch {
      contenido = null;
    }
  }

  if (respuesta.ok) {
    if (contenido === null) {
      throw new ErrorApi(respuesta.status, "RESPUESTA_INVALIDA", "El servidor devolvió una respuesta inesperada.");
    }
    return contenido as T;
  }

  if (esCuerpoError(contenido)) {
    const { codigo, mensaje, detalles } = contenido.error;
    throw new ErrorApi(respuesta.status, codigo, mensaje, detalles ?? []);
  }
  // Sin cuerpo JSON: ruta inexistente en Express o backend apagado detrás del proxy.
  if (respuesta.status === 404) {
    throw new ErrorApi(404, "RUTA_NO_ENCONTRADA", "El recurso solicitado no existe.");
  }
  if (respuesta.status >= 500) {
    throw new ErrorApi(respuesta.status, "SERVIDOR_NO_DISPONIBLE", "El servidor no está disponible en este momento. Intentá más tarde.");
  }
  throw new ErrorApi(respuesta.status, "ERROR_DESCONOCIDO", "Ocurrió un error inesperado.");
}

/**
 * Clave aleatoria de 32 bytes en base64url (43 caracteres) que exige el backend
 * en Idempotency-Key. Generarla una vez por intento de reserva y reutilizarla en
 * los reintentos: así un doble clic no crea dos turnos.
 */
export function generarClaveIdempotencia(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/gu, "-").replace(/\//gu, "_").replace(/=+$/u, "");
}

type ConSenal = { signal?: AbortSignal };

export const api = {
  servicios: {
    listar: (filtros: FiltrosPaginacion = {}, { signal }: ConSenal = {}) =>
      solicitar<RespuestaPaginada<Servicio>>("/services", { consulta: filtros, signal }),
    obtener: async (id: string, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<Servicio>>(`/services/${encodeURIComponent(id)}`, { signal })).datos,
  },

  barberos: {
    listar: (filtros: FiltrosPaginacion = {}, { signal }: ConSenal = {}) =>
      solicitar<RespuestaPaginada<Barbero>>("/barbers", { consulta: filtros, signal }),
    obtener: async (id: string, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<Barbero>>(`/barbers/${encodeURIComponent(id)}`, { signal })).datos,
    servicios: async (id: string, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<ServicioDeBarbero[]>>(`/barbers/${encodeURIComponent(id)}/services`, { signal })).datos,
  },

  reservas: {
    disponibilidad: async (consulta: ConsultaDisponibilidad, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<Disponibilidad>>("/appointments/availability", { consulta, signal })).datos,
    crear: async (datos: DatosNuevaReserva, claveIdempotencia: string) =>
      (await solicitar<RespuestaDatos<ResultadoReserva>>("/public/appointments", {
        metodo: "POST",
        cuerpo: datos,
        cabeceras: { "Idempotency-Key": claveIdempotencia },
      })).datos,
    consultar: async (id: string, tokenGestion: string, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<TurnoPublico>>(`/public/appointments/${encodeURIComponent(id)}`, {
        cabeceras: { "X-Appointment-Token": tokenGestion },
        signal,
      })).datos,
    cancelar: async (id: string, tokenGestion: string) =>
      (await solicitar<RespuestaDatos<TurnoPublico>>(`/public/appointments/${encodeURIComponent(id)}/cancel`, {
        metodo: "POST",
        cabeceras: { "X-Appointment-Token": tokenGestion },
      })).datos,
  },

  autenticacion: {
    iniciarSesion: async (email: string, password: string) =>
      (await solicitar<RespuestaDatos<Sesion>>("/auth/login", { metodo: "POST", cuerpo: { email, password } })).datos,
    usuarioActual: async (token: string, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<Usuario>>("/auth/me", { token, signal })).datos,
    sesionActual: ({ signal }: ConSenal = {}) =>
      solicitar<RespuestaDatos<Usuario> & { expiresAt: number }>("/auth/me", { signal }),
    registrar: async (datos: { name: string; surname: string; email: string; password: string }) =>
      (await solicitar<RespuestaDatos<Sesion>>("/auth/register", { metodo: "POST", cuerpo: datos })).datos,
    cerrarSesion: () => solicitar<void>("/auth/logout", { metodo: "POST" }),
  },

  panel: {
    crearServicio: async (token: string, datos: DatosServicio) =>
      (await solicitar<RespuestaDatos<Servicio>>("/services", { metodo: "POST", token, cuerpo: datos })).datos,
    editarServicio: async (token: string, id: string, datos: DatosServicio) =>
      (await solicitar<RespuestaDatos<Servicio>>('/services/' + encodeURIComponent(id), { metodo: "PATCH", token, cuerpo: datos })).datos,
    desactivarServicio: (token: string, id: string) =>
      solicitar<void>('/services/' + encodeURIComponent(id), { metodo: "DELETE", token }),
    /** Solo ADMIN: inactivos o todos. Sin token, usar api.servicios.listar (solo activos). */
    listarServicios: (token: string, filtros: FiltrosPaginacion & { estado: "inactivos" | "todos" }, { signal }: ConSenal = {}) =>
      solicitar<RespuestaPaginada<Servicio>>("/services", { token, consulta: filtros, signal }),
    activarServicio: async (token: string, id: string) =>
      (await solicitar<RespuestaDatos<Servicio>>('/services/' + encodeURIComponent(id) + '/activar', { metodo: "PATCH", token })).datos,

    /** Agenda del barbero logueado (ADMIN o BARBER con perfil). */
    agendaPropia: (token: string, filtros: FiltrosTurnos = {}, { signal }: ConSenal = {}) =>
      solicitar<RespuestaPaginada<TurnoInterno>>("/appointments/me", { token, consulta: filtros, signal }),
    /** Todos los turnos (solo ADMIN). */
    listarTurnos: (token: string, filtros: FiltrosTurnos = {}, { signal }: ConSenal = {}) =>
      solicitar<RespuestaPaginada<TurnoInterno>>("/appointments", { token, consulta: filtros, signal }),
    obtenerTurno: async (token: string, id: string, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<TurnoInterno>>(`/appointments/${encodeURIComponent(id)}`, { token, signal })).datos,
    /** Solo COMPLETED o NO_SHOW, y únicamente cuando el turno ya terminó. */
    cambiarEstado: async (token: string, id: string, status: Extract<EstadoTurno, "COMPLETED" | "NO_SHOW">) =>
      (await solicitar<RespuestaDatos<TurnoInterno>>(`/appointments/${encodeURIComponent(id)}/status`, {
        metodo: "PATCH",
        token,
        cuerpo: { status },
      })).datos,
    // ----- Barberos (solo ADMIN) -----
    listarBarberos: (token: string, filtros: FiltrosPaginacion = {}, { signal }: ConSenal = {}) =>
      solicitar<RespuestaPaginada<BarberoAdmin>>("/barbers/admin", { token, consulta: filtros, signal }),
    listarUsuarios: (token: string, filtros: FiltrosPaginacion = {}, { signal }: ConSenal = {}) =>
      solicitar<RespuestaPaginada<UsuarioAdmin>>("/users", { token, consulta: filtros, signal }),
    listarRoles: async (token: string) =>
      (await solicitar<RespuestaDatos<Usuario["role"][]>>("/users/roles", { token })).datos,
    crearCuentaBarbero: async (token: string, datos: DatosCuentaBarbero) => {
      const rol = (await api.panel.listarRoles(token)).find((r) => r.name === "BARBER");
      if (!rol) throw new ErrorApi(409, "ROL_INEXISTENTE", "No está configurado el rol BARBER. Contactá al administrador.");
      return (await solicitar<RespuestaDatos<UsuarioAdmin>>("/users", {
        metodo: "POST", token, cuerpo: { ...datos, roleId: rol.id },
      })).datos;
    },
    crearBarbero: async (token: string, datos: DatosCrearBarbero) =>
      (await solicitar<RespuestaDatos<BarberoAdmin>>("/barbers", { metodo: "POST", token, cuerpo: datos })).datos,
    editarBarbero: async (token: string, id: string, datos: DatosEditarBarbero) =>
      (await solicitar<RespuestaDatos<BarberoAdmin>>("/barbers/" + encodeURIComponent(id), { metodo: "PATCH", token, cuerpo: datos })).datos,
    desactivarBarbero: (token: string, id: string) =>
      solicitar<void>("/barbers/" + encodeURIComponent(id), { metodo: "DELETE", token }),
    /** Reemplaza la lista completa de servicios del barbero (solo perfiles activos). */
    asignarServicios: async (token: string, id: string, serviceIds: string[]) =>
      (await solicitar<RespuestaDatos<ServicioDeBarbero[]>>("/barbers/" + encodeURIComponent(id) + "/services", { metodo: "PUT", token, cuerpo: { serviceIds } })).datos,

    // ----- Horarios (solo ADMIN) -----
    agendaBarbero: async (token: string, id: string, rango: { from?: string; to?: string } = {}, { signal }: ConSenal = {}) =>
      (await solicitar<RespuestaDatos<AgendaBarbero>>("/barbers/" + encodeURIComponent(id) + "/schedule", { token, consulta: rango, signal })).datos,
    /** version debe ser la última leída; si cambió, la API responde 409 AGENDA_DESACTUALIZADA. */
    guardarSemana: async (token: string, id: string, version: number, intervals: IntervaloSemanal[]) =>
      (await solicitar<RespuestaDatos<AgendaBarbero>>("/barbers/" + encodeURIComponent(id) + "/schedule", { metodo: "PUT", token, cuerpo: { version, intervals } })).datos,
    crearBloqueo: async (token: string, id: string, datos: DatosBloqueo) =>
      (await solicitar<RespuestaDatos<BloqueoAgenda>>("/barbers/" + encodeURIComponent(id) + "/blocks", { metodo: "POST", token, cuerpo: datos })).datos,
    eliminarBloqueo: (token: string, id: string, blockId: string) =>
      solicitar<void>("/barbers/" + encodeURIComponent(id) + "/blocks/" + encodeURIComponent(blockId), { metodo: "DELETE", token }),

    /** Turno manual (solo ADMIN). Mismo cuerpo que la reserva pública; 201 nuevo, 200 reintento idempotente. */
    crearTurno: async (token: string, datos: DatosNuevaReserva, claveIdempotencia: string) =>
      (await solicitar<RespuestaDatos<ResultadoReserva>>("/appointments", {
        metodo: "POST",
        token,
        cuerpo: datos,
        cabeceras: { "Idempotency-Key": claveIdempotencia },
      })).datos,

    /** Solo ADMIN y antes del inicio del turno. */
    cancelarTurno: async (token: string, id: string) =>
      (await solicitar<RespuestaDatos<TurnoInterno>>(`/appointments/${encodeURIComponent(id)}/cancel`, {
        metodo: "POST",
        token,
      })).datos,
  },
};
