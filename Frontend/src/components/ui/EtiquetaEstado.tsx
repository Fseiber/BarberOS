import type { EstadoTurno } from "@/types/api";

export const ESTADOS_TURNO: Record<EstadoTurno, { texto: string; clase: string; icono: string }> = {
  RESERVED: { texto: "Reservado", clase: "border-sky-300/50 bg-sky-500/10 text-sky-200", icono: "◷" },
  CANCELLED: { texto: "Cancelado", clase: "border-red-300/50 bg-red-500/10 text-red-200", icono: "×" },
  COMPLETED: { texto: "Completado", clase: "border-emerald-300/50 bg-emerald-500/10 text-emerald-200", icono: "✓" },
  NO_SHOW: { texto: "Ausente", clase: "border-amber-300/50 bg-amber-500/10 text-amber-200", icono: "!" },
};

export function EtiquetaEstado({ estado }: { estado: EstadoTurno }) {
  const { texto, clase, icono } = ESTADOS_TURNO[estado];
  return <span className={`appointment-status inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${clase}`}><span aria-hidden="true">{icono}</span>{texto}</span>;
}
