import { Button } from "@/components/ui/Button";
import type { DetalleErrorApi } from "@/types/api";
import { mensajeComprensible } from "@/lib/mensajes-ux";

/** Acepta un ErrorApi o un objeto plano equivalente (necesario al pasar del servidor al cliente). */
export type ErrorMostrable = { message: string; detalles: DetalleErrorApi[]; codigo?: string };

type MensajeErrorProps = {
  error: ErrorMostrable;
  titulo?: string;
  /** Si se indica, muestra un botón para reintentar. */
  onReintentar?: () => void;
  className?: string;
};

export function MensajeError({ error, titulo = "No pudimos completar la operación", onReintentar, className = "" }: MensajeErrorProps) {
  return (
    <div role="alert" className={`rounded-sm border border-red-400/40 bg-red-500/10 p-5 text-sm ${className}`}>
      <p className="font-semibold text-foreground">{titulo}</p>
      <p className="mt-2 leading-6 text-muted">{mensajeComprensible(error)}</p>
      {error.detalles.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
          {error.detalles.map((detalle) => (
            <li key={`${detalle.campo}-${detalle.mensaje}`}>
              {detalle.campo && <span className="text-foreground">{detalle.campo}: </span>}
              {detalle.mensaje}
            </li>
          ))}
        </ul>
      )}
      {onReintentar && (
        <Button variant="secondary" className="mt-4" onClick={onReintentar}>
          Reintentar
        </Button>
      )}
    </div>
  );
}
