import type { ReactNode } from "react";

/** Mantiene los campos montados y sus valores al navegar entre pasos. */
export function Paso({ numero, titulo, descripcion, activo = true, children }: {
  numero: number; titulo: string; descripcion?: string; activo?: boolean; children: ReactNode;
}) {
  return (
    <fieldset hidden={!activo} className="booking-step">
      <legend className="sr-only">{`Paso ${numero}: ${titulo}`}</legend>
      <div className="mb-6">
        <p className="eyebrow mb-3">Paso {String(numero).padStart(2, "0")}</p>
        <h2 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{titulo}</h2>
        {descripcion && <p className="mt-3 text-sm leading-7 text-muted">{descripcion}</p>}
      </div>
      {children}
    </fieldset>
  );
}
