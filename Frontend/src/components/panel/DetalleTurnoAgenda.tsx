import { useEffect, useRef } from "react";
import { TurnoPanel } from "@/components/panel/TurnoPanel";
import { fechaHoraLocal } from "@/lib/reservas";
import type { ComponentProps } from "react";

export function DetalleTurnoAgenda({ cerrar, ...props }: ComponentProps<typeof TurnoPanel> & { cerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const actual = dialogo.current;
    actual?.showModal();
    return () => { actual?.close(); };
  }, []);
  return (
    <dialog ref={dialogo} className="public-theme panel-theme panel-detail-dialog" aria-labelledby="detalle-turno-dialog" onClose={() => {
      // Strict Mode puede reabrirlo antes de entregar el evento close de la limpieza.
      if (!dialogo.current?.open) cerrar();
    }}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="detalle-turno-dialog" className="text-xl font-semibold">Detalle del turno</h2>
        <button type="button" className="panel-close-detail" onClick={() => dialogo.current?.close()} aria-label="Cerrar detalle">×</button>
      </div>
      <p className="mb-4 text-sm text-muted">{fechaHoraLocal(props.turno.startsAt)} · Hora de Argentina</p>
      <TurnoPanel {...props} />
    </dialog>
  );
}
