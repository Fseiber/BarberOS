"use client";

import { useId, useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & { etiqueta: string };

/** Conserva nombres, autocomplete, validaciones y valor del input al cambiar su visibilidad. */
export function CampoPassword({ etiqueta, className = "panel-control", ...props }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div>
    <label htmlFor={id} className="block text-sm">{etiqueta}</label>
    <div className="password-control mt-2">
      <input {...props} id={id} type={visible ? "text" : "password"} className={className} />
      <button type="button" className="password-toggle" aria-controls={id} aria-pressed={visible}
        aria-label={`${visible ? "Ocultar" : "Mostrar"}: ${etiqueta.toLocaleLowerCase("es-AR")}`} disabled={props.disabled} onClick={() => setVisible(v => !v)}>
        {visible ? "Ocultar" : "Mostrar"}
      </button>
    </div>
  </div>;
}
