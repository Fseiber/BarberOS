import type { BloqueoAgenda, DatosBloqueo, IntervaloSemanal, TipoBloqueo } from "@/types/api";

export const ZONA_BARBERIA = "America/Argentina/Buenos_Aires";

/** 1 = lunes … 7 = domingo, como el backend. */
export const DIAS_SEMANA = [
  { weekday: 1, nombre: "Lunes" }, { weekday: 2, nombre: "Martes" }, { weekday: 3, nombre: "Miércoles" },
  { weekday: 4, nombre: "Jueves" }, { weekday: 5, nombre: "Viernes" }, { weekday: 6, nombre: "Sábado" },
  { weekday: 7, nombre: "Domingo" },
] as const;

export const TIPOS_BLOQUEO: Record<TipoBloqueo, string> = {
  UNAVAILABLE: "No disponible",
  TIME_OFF: "Franco / vacaciones",
  BREAK: "Descanso",
};

export const MAX_INTERVALOS = 56;
const HORA_INICIO = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;
const HORA_FIN = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/u;

/** Solo convierte horas completas y válidas; nunca corrige ni borra entradas inválidas. */
export function normalizarHoraSemanal(valor: string, campo: "start" | "end") {
  const candidata = /^\d{4}$/u.test(valor) ? `${valor.slice(0, 2)}:${valor.slice(2)}` : valor;
  return (campo === "start" ? HORA_INICIO : HORA_FIN).test(candidata) ? candidata : valor;
}

export type FilaIntervalo = IntervaloSemanal & { clave: string };

export function minutos(hora: string) {
  const [h, m] = hora.split(":").map(Number);
  return h! * 60 + m!;
}

/** Refleja esquemaSemana: formato, inicio < fin y sin superposición dentro del día (tocarse está permitido). */
export function validarSemana(filas: FilaIntervalo[]) {
  const errores: Record<string, string> = {};
  const generales: string[] = [];
  if (filas.length > MAX_INTERVALOS) generales.push(`Se admiten como máximo ${MAX_INTERVALOS} intervalos por semana.`);
  for (const fila of filas) {
    if (!HORA_INICIO.test(fila.start) || !HORA_FIN.test(fila.end)) errores[fila.clave] = "Ingresá una hora válida con cuatro dígitos (0900) o HH:mm (09:00). Solo el fin admite 2400 o 24:00.";
    else if (minutos(fila.start) >= minutos(fila.end)) errores[fila.clave] = "El inicio debe ser anterior al fin.";
  }
  for (const { weekday } of DIAS_SEMANA) {
    const delDia = filas.filter((f) => f.weekday === weekday && !errores[f.clave])
      .sort((a, b) => minutos(a.start) - minutos(b.start));
    for (let i = 1; i < delDia.length; i++) {
      if (minutos(delDia[i - 1]!.end) > minutos(delDia[i]!.start)) {
        errores[delDia[i]!.clave] = `Se superpone con ${delDia[i - 1]!.start}–${delDia[i - 1]!.end}.`;
      }
    }
  }
  return { errores, generales, valido: !generales.length && !Object.keys(errores).length };
}

/** Cuerpo para PUT /schedule, ordenado y sin claves locales. */
export function intervalosParaGuardar(filas: FilaIntervalo[]): IntervaloSemanal[] {
  return [...filas].sort((a, b) => a.weekday - b.weekday || minutos(a.start) - minutos(b.start))
    .map(({ weekday, start, end }) => ({ weekday, start, end }));
}

export function semanaModificada(original: IntervaloSemanal[], filas: FilaIntervalo[]) {
  return JSON.stringify(intervalosParaGuardar(original.map((i, n) => ({ ...i, clave: String(n) }))))
    !== JSON.stringify(intervalosParaGuardar(filas));
}

export function hoyLocal(ahora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_BARBERIA, year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

export function sumarDias(fecha: string, dias: number) {
  const d = new Date(fecha + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Desfase de la barbería para esa fecha (ej. "-03:00"), calculado con la base de zonas del navegador. */
export function desfaseZona(fecha: string) {
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: ZONA_BARBERIA, timeZoneName: "longOffset" })
    .formatToParts(new Date(fecha + "T12:00:00Z"));
  const nombre = partes.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  return nombre === "GMT" ? "+00:00" : nombre.replace("GMT", "");
}

export type FormBloqueo =
  | { modo: "dias"; desde: string; hasta: string; kind: TipoBloqueo; reason: string }
  | { modo: "horas"; fecha: string; inicio: string; fin: string; kind: TipoBloqueo; reason: string };

/** Valida y arma el cuerpo de POST /blocks. Máximo 31 días, como exige la API. */
export function construirBloqueo(form: FormBloqueo): { datos?: DatosBloqueo; error?: string } {
  const reason = form.reason.trim();
  if (reason.length > 500 || reason.includes("\0")) return { error: "El motivo admite hasta 500 caracteres." };
  const base = { kind: form.kind, reason: reason || null };
  const fechaValida = (f: string) => /^\d{4}-\d{2}-\d{2}$/u.test(f) && f >= "2000-01-01" && f <= "2100-12-31";
  if (form.modo === "dias") {
    if (!fechaValida(form.desde) || !fechaValida(form.hasta)) return { error: "Elegí fechas válidas." };
    if (form.hasta < form.desde) return { error: "La fecha final no puede ser anterior a la inicial." };
    if (form.hasta > sumarDias(form.desde, 30)) return { error: "Un bloqueo puede abarcar como máximo 31 días." };
    if (form.desde === form.hasta) return { datos: { date: form.desde, ...base } };
    const fin = sumarDias(form.hasta, 1);
    return { datos: { startsAt: `${form.desde}T00:00:00${desfaseZona(form.desde)}`, endsAt: `${fin}T00:00:00${desfaseZona(fin)}`, ...base } };
  }
  if (!fechaValida(form.fecha)) return { error: "Elegí una fecha válida." };
  if (!HORA_INICIO.test(form.inicio) || !HORA_INICIO.test(form.fin)) return { error: "Usá horas HH:MM." };
  if (minutos(form.inicio) >= minutos(form.fin)) return { error: "La hora de inicio debe ser anterior a la de fin." };
  const desfase = desfaseZona(form.fecha);
  return { datos: { startsAt: `${form.fecha}T${form.inicio}:00${desfase}`, endsAt: `${form.fecha}T${form.fin}:00${desfase}`, ...base } };
}

const formatoBloqueo = new Intl.DateTimeFormat("es-AR", {
  timeZone: ZONA_BARBERIA, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function describirBloqueo(bloqueo: Pick<BloqueoAgenda, "startsAt" | "endsAt">) {
  return `${formatoBloqueo.format(new Date(bloqueo.startsAt))} → ${formatoBloqueo.format(new Date(bloqueo.endsAt))}`;
}
