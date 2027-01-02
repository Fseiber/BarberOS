import { formatearDuracion, formatearPrecio } from "@/lib/formato";
import { etiquetaFecha, horaLocal } from "@/lib/reservas";

type Props = {
  servicios: string[]; barbero: string; fecha: string | null; inicio?: string;
  precio: string; duracion: number; zona?: string;
  movil?: boolean;
};

export function ResumenReserva({ servicios, barbero, fecha, inicio, precio, duracion, zona, movil = false }: Props) {
  const tituloId = movil ? "seleccion-movil-titulo" : "seleccion-titulo";
  return (
    <aside tabIndex={movil ? 0 : undefined} className={movil ? "booking-summary booking-summary-mobile" : "booking-summary booking-summary-desktop"} aria-labelledby={tituloId}>
      <p className="eyebrow mb-3">Tu próxima visita</p>
      <h2 id={tituloId} className="text-xl font-semibold tracking-tight">Así viene tu reserva</h2>
      <dl className="mt-6 grid gap-5 text-sm">
        <div><dt className="text-xs text-muted">Servicios</dt><dd className="mt-2 leading-6">{servicios.length ? servicios.join(" + ") : "Elegí tus servicios"}</dd></div>
        <div><dt className="text-xs text-muted">Profesional</dt><dd className="mt-2">{barbero}</dd></div>
        <div><dt className="text-xs text-muted">Fecha y hora</dt><dd className="mt-2 leading-6 first-letter:uppercase">{fecha ? etiquetaFecha(fecha, true) : "A elegir"}{inicio && <span className="block">{horaLocal(inicio, zona)} h · Hora de Argentina</span>}</dd></div>
      </dl>
      <div className="mt-6 border-t border-line pt-5">
        <div className="flex justify-between gap-3 text-sm"><span className="text-muted">Duración</span><span>{formatearDuracion(duracion)}</span></div>
        <div className="mt-4 flex items-center justify-between gap-3"><span className="text-sm">Total</span><span className="text-2xl font-semibold tracking-tight">{formatearPrecio(precio)}</span></div>
        <p className="mt-4 text-xs leading-6 text-muted">El horario queda reservado únicamente después de confirmar. El precio se verifica con la barbería.</p>
      </div>
    </aside>
  );
}
