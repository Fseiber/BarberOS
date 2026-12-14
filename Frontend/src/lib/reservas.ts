// Reglas de reserva replicadas del backend (Backend/src/modules/appointments/appointments.schemas.ts
// y Backend/src/shared/utils/booking.rules.ts) para validar antes de enviar.

export const ZONA_BARBERIA = "America/Argentina/Buenos_Aires";
/** El backend admite desde hoy hasta hoy + 7 días, ambos incluidos. */
export const DIAS_RESERVA = 7;
export const MAX_SERVICIOS = 5;
export const MAX_NOMBRE = 100;
export const MAX_NOTAS = 500;

const formateadorFechaLocal = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA_BARBERIA, year: "numeric", month: "2-digit", day: "2-digit",
});

/** Fecha AAAA-MM-DD en la zona de la barbería. */
export function fechaLocal(instante = new Date()): string {
  return formateadorFechaLocal.format(instante);
}

export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Las 8 fechas que acepta la API: hoy y los 7 días siguientes. */
export function fechasReservables(ahora = new Date()): string[] {
  const hoy = fechaLocal(ahora);
  return Array.from({ length: DIAS_RESERVA + 1 }, (_, indice) => sumarDias(hoy, indice));
}

const formateadorDia = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const formateadorDiaLargo = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** "2026-12-18" → "vie, 18 dic" */
export function etiquetaFecha(fecha: string, larga = false): string {
  const instante = new Date(`${fecha}T12:00:00Z`);
  return (larga ? formateadorDiaLargo : formateadorDia).format(instante);
}

const formateadorSemana = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", weekday: "short" });
const formateadorDiaMes = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", day: "numeric", month: "short" });

/** Partes para los botones de fecha: { semana: "vie", dia: "18 dic" } */
export function partesFecha(fecha: string) {
  const instante = new Date(`${fecha}T12:00:00Z`);
  return { semana: formateadorSemana.format(instante).replace(".", ""), dia: formateadorDiaMes.format(instante).replace(".", "") };
}

/** Hora local de un instante ISO: "10:15" */
export function horaLocal(iso: string, zona = ZONA_BARBERIA): string {
  return new Intl.DateTimeFormat("es-AR", { timeZone: zona, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

/** Fecha y hora legibles: "viernes, 18 de diciembre, 10:15" */
export function fechaHoraLocal(iso: string, zona = ZONA_BARBERIA): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: zona, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(iso));
}

// ---------- Validación de datos del cliente ----------

const CONTROL_NOMBRE = /[\u0000-\u001f\u007f]/u;
const CONTROL_NOTAS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;

export function validarNombre(valor: string): string | null {
  const limpio = valor.trim();
  if (!limpio) return "Ingresá tu nombre.";
  if (limpio.length > MAX_NOMBRE) return `El nombre puede tener hasta ${MAX_NOMBRE} caracteres.`;
  if (CONTROL_NOMBRE.test(limpio)) return "El nombre contiene caracteres no permitidos.";
  return null;
}

/** Igual que el backend: quita espacios, paréntesis y guiones. */
export function normalizarTelefono(valor: string): string {
  return valor.trim().replace(/[ ()-]/gu, "");
}

export function validarTelefono(valor: string): string | null {
  if (!valor.trim()) return "Ingresá tu teléfono.";
  if (valor.trim().length > 40) return "El teléfono es demasiado largo.";
  if (!/^\+[1-9]\d{7,14}$/u.test(normalizarTelefono(valor))) {
    return "Usá formato internacional con + y entre 8 y 15 dígitos. Ej.: +54 9 11 1234 5678";
  }
  return null;
}

export function validarNotas(valor: string): string | null {
  const limpio = valor.trim();
  if (limpio.length > MAX_NOTAS) return `Las observaciones pueden tener hasta ${MAX_NOTAS} caracteres.`;
  if (CONTROL_NOTAS.test(limpio)) return "Las observaciones contienen caracteres no permitidos.";
  return null;
}

// ---------- Acceso de gestión (secreto) en sessionStorage ----------

export type AccesoReserva = { token: string; vence: string };

const PREFIJO = "barberos.reserva.";

export function guardarAcceso(id: string, acceso: AccesoReserva) {
  try {
    sessionStorage.setItem(PREFIJO + id, JSON.stringify(acceso));
  } catch {
    // Almacenamiento no disponible (modo privado estricto): la reserva sigue siendo válida.
  }
}

/** Devuelve el texto guardado (para useSyncExternalStore, que compara por valor). */
export function leerAccesoCrudo(id: string): string | null {
  try {
    return sessionStorage.getItem(PREFIJO + id);
  } catch {
    return null;
  }
}

export function interpretarAcceso(crudo: string | null): AccesoReserva | null {
  if (!crudo) return null;
  try {
    const dato = JSON.parse(crudo) as Partial<AccesoReserva>;
    if (typeof dato.token !== "string" || typeof dato.vence !== "string") return null;
    if (Date.parse(dato.vence) <= Date.now()) return null;
    return { token: dato.token, vence: dato.vence };
  } catch {
    return null;
  }
}
