import { ESTADOS_TURNO, EtiquetaEstado } from "@/components/ui/EtiquetaEstado";
import { etiquetaFecha, horaLocal, partesFecha } from "@/lib/reservas";
import type { TurnoInterno } from "@/types/api";

export function CalendarioSemana({ dias, hoy, seleccion, turnos, seleccionar, abrir }: {
  dias: string[]; hoy: string; seleccion: string; turnos: Record<string, TurnoInterno[]>;
  seleccionar: (fecha: string) => void; abrir: (turno: TurnoInterno) => void;
}) {
  return (
    <>
      <div className="panel-day-selector" role="group" aria-label="Días de la semana">
        {dias.map((dia) => {
          const partes = partesFecha(dia);
          return <button key={dia} type="button" aria-label={etiquetaFecha(dia, true)} aria-pressed={seleccion === dia} aria-current={dia === hoy ? "date" : undefined} onClick={() => seleccionar(dia)}>
            <span className="text-xs capitalize">{partes.semana}</span>
            <span className="text-sm font-semibold">{partes.dia.split(" ")[0]}</span>
            <span className="text-xs text-muted">{dia === hoy ? "Hoy · " : ""}{turnos[dia]?.length ?? 0}</span>
          </button>;
        })}
      </div>
      <div className="panel-week-grid hidden xl:grid">
        {dias.map((dia) => <section key={dia} aria-label={etiquetaFecha(dia, true)} className={seleccion === dia ? "panel-day-selected" : ""}>
          <p className="mb-4 text-xs text-muted">{(turnos[dia] ?? []).length} turnos</p>
          {(turnos[dia] ?? []).map((turno) => (
            <button key={turno.id} type="button" data-status={turno.status} className="panel-appointment" onClick={() => abrir(turno)}
              aria-label={`Ver turno de ${turno.clientName}, ${horaLocal(turno.startsAt)}, ${turno.barber.displayName}, ${ESTADOS_TURNO[turno.status].texto}`}>
              <span className="block text-sm font-semibold">{horaLocal(turno.startsAt)}</span>
              <span className="mt-2 block truncate text-xs font-medium">{turno.clientName}</span>
              <span className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{turno.services.map((s) => s.name).join(" + ")}</span>
              <span className="mt-2 block truncate text-xs text-muted">{turno.barber.displayName}</span>
              <span className="mt-3 block"><EtiquetaEstado estado={turno.status} /></span>
            </button>
          ))}
          {!turnos[dia]?.length && <p className="text-xs leading-6 text-muted">Sin turnos</p>}
        </section>)}
      </div>
      <section className="mt-6 grid gap-3 xl:hidden" aria-label={`Turnos de ${etiquetaFecha(seleccion, true)}`}>
        <h2 className="mb-1 text-base font-medium first-letter:uppercase">{etiquetaFecha(seleccion, true)}</h2>
        {(turnos[seleccion] ?? []).map((turno) => <button key={turno.id} type="button" data-status={turno.status} className="panel-mobile-appointment" onClick={() => abrir(turno)}>
          <span className="flex items-start justify-between gap-3"><strong>{horaLocal(turno.startsAt)} · {turno.clientName}</strong><EtiquetaEstado estado={turno.status} /></span>
          <span className="mt-3 block text-sm leading-6 text-muted">{turno.services.map((s) => s.name).join(" + ")}</span>
          <span className="mt-2 block text-xs text-muted">{turno.barber.displayName} · Ver detalle ↗</span>
        </button>)}
        {!turnos[seleccion]?.length && <p className="rounded-xl border border-dashed border-line p-6 text-sm text-muted">No hay turnos para este día.</p>}
      </section>
    </>
  );
}
