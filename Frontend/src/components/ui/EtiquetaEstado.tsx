import type { EstadoTurno } from "@/types/api";

export const ESTADOS_TURNO: Record<EstadoTurno, { texto: string; clase: string }> = {
  RESERVED: { texto: "Confirmada", clase: "border-accent/40 bg-accent/10 text-accent" },
  CANCELLED: { texto: "Cancelada", clase: "border-red-400/40 bg-red-500/10 text-red-300" },
  COMPLETED: { texto: "Completada", clase: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300" },
  NO_SHOW: { texto: "No asistió", clase: "border-line text-muted" },
};

export function EtiquetaEstado({ estado }: { estado: EstadoTurno }) {
  const { texto, clase } = ESTADOS_TURNO[estado];
  return <span className={`inline-block rounded-full border px-3 py-1 text-xs whitespace-nowrap ${clase}`}>{texto}</span>;
}
