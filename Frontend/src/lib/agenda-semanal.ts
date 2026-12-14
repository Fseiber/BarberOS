import { api } from "@/lib/api";
import { fechaLocal, sumarDias } from "@/lib/reservas";
import type { EstadoTurno, TurnoInterno } from "@/types/api";

export function lunesDeSemana(fecha: string) {
  const dia = new Date(fecha + "T12:00:00Z").getUTCDay() || 7;
  return sumarDias(fecha, 1 - dia);
}

export function diasDeSemana(inicio: string) {
  return Array.from({ length: 7 }, (_, index) => sumarDias(inicio, index));
}

export function agruparTurnos(dias: string[], turnos: TurnoInterno[]) {
  return Object.fromEntries(dias.map((dia) => [dia, turnos
    .filter((turno) => fechaLocal(new Date(turno.startsAt)) === dia)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id))]));
}

export async function consultarSemanaPanel({
  token, esAdmin, inicio, estado, barbero, signal, dias = 7,
}: { token: string; esAdmin: boolean; inicio: string; estado: EstadoTurno | ""; barbero: string; signal: AbortSignal; dias?: number }) {
  const datos: TurnoInterno[] = [];
  let pagina = 1;
  let totalPaginas = 1;
  do {
    signal.throwIfAborted();
    const filtros = { from: inicio, to: sumarDias(inicio, dias - 1), status: estado || undefined, pagina, limite: 100 };
    const respuesta = esAdmin
      ? await api.panel.listarTurnos(token, { ...filtros, barberId: barbero || undefined }, { signal })
      : await api.panel.agendaPropia(token, filtros, { signal });
    datos.push(...respuesta.datos);
    totalPaginas = respuesta.paginacion.totalPaginas;
    pagina++;
  } while (pagina <= totalPaginas);
  return { datos, ahora: Date.now() };
}

/** Turnos confirmados desde hoy hasta el final de la ventana de reservas (hoy + 7 días). */
export async function consultarProximosPanel({ token, esAdmin, barbero, signal, ahora = new Date() }: {
  token: string; esAdmin: boolean; barbero: string; signal: AbortSignal; ahora?: Date;
}) {
  const { datos } = await consultarSemanaPanel({ token, esAdmin, inicio: fechaLocal(ahora), estado: "RESERVED", barbero, signal, dias: 8 });
  return datos.filter((turno) => Date.parse(turno.endsAt) > ahora.getTime());
}

/** Próximos turnos que no se ven en la semana mostrada (p. ej. un domingo, con reservas desde el lunes). */
export function proximosFueraDeSemana(proximos: TurnoInterno[], dias: string[]) {
  return proximos.filter((turno) => !dias.includes(fechaLocal(new Date(turno.startsAt))));
}
