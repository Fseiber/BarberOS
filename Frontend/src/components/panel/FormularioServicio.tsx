"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { MensajeError } from "@/components/ui/MensajeError";
import { aErrorApi, api, type ErrorApi } from "@/lib/api";
import { advertirRenombre, validarServicio, type CamposServicio, type ErroresServicio } from "@/lib/servicios-panel";
import type { Servicio } from "@/types/api";

export function FormularioServicio({ servicio, token, revisarError, alGuardar, cerrar, alProcesar }: {
  servicio?: Servicio; token: string; revisarError: (error: unknown) => void;
  alGuardar: (mensaje: string) => void; cerrar: () => void; alProcesar: (valor: boolean) => void;
}) {
  const [campos, setCampos] = useState<CamposServicio>(() => ({
    name: servicio?.name ?? "", description: servicio?.description ?? "",
    price: servicio?.price ?? "", durationMin: servicio ? String(servicio.durationMin) : "",
  }));
  const [errores, setErrores] = useState<ErroresServicio>({});
  const [error, setError] = useState<ErrorApi | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [aceptaRenombre, setAceptaRenombre] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  const renombre = !!servicio && advertirRenombre(servicio.name, campos.name);

  function cambiar(campo: keyof CamposServicio, valor: string) {
    setCampos((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actual) => ({ ...actual, [campo]: undefined }));
    setConfirmando(false);
    setAceptaRenombre(false);
    setError(null);
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enCurso.current) return;
    const { datos, errores: fallos } = validarServicio(campos);
    setErrores(fallos);
    if (Object.keys(fallos).length) return;
    if (renombre && !aceptaRenombre) return;
    if (servicio && !confirmando) { setConfirmando(true); return; }
    enCurso.current = true;
    setGuardando(true);
    alProcesar(true);
    setError(null);
    try {
      if (servicio) await api.panel.editarServicio(token, servicio.id, datos);
      else await api.panel.crearServicio(token, datos);
      alGuardar(servicio ? "Servicio actualizado correctamente." : "Servicio creado correctamente.");
    } catch (causa) {
      revisarError(causa);
      setError(aErrorApi(causa));
    } finally { enCurso.current = false; setGuardando(false); alProcesar(false); }
  }

  function campo(nombre: keyof CamposServicio, titulo: string, extra: { maxLength?: number; inputMode?: "decimal" | "numeric" } = {}) {
    return <label className="panel-filter" htmlFor={"servicio-" + nombre}>{titulo}
      <input id={"servicio-" + nombre} className="panel-control" value={campos[nombre]} onChange={(evento) => cambiar(nombre, evento.target.value)}
        {...extra} aria-invalid={!!errores[nombre]} aria-describedby={errores[nombre] ? "error-" + nombre : undefined} />
      {errores[nombre] && <span id={"error-" + nombre} className="text-sm text-red-200">{errores[nombre]}</span>}
    </label>;
  }

  return (
    <section className="my-6 rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-labelledby="titulo-formulario-servicio">
      <h2 id="titulo-formulario-servicio" className="text-xl font-semibold">{servicio ? "Editar servicio" : "Nuevo servicio"}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Los cambios se envían únicamente al guardar. Los precios se expresan en pesos argentinos.</p>
      <form className="mt-6 space-y-5" onSubmit={(evento) => void enviar(evento)} noValidate>
        <fieldset disabled={guardando} className="grid min-w-0 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">{campo("name", "Nombre", { maxLength: 100 })}</div>
          <label className="panel-filter sm:col-span-2" htmlFor="servicio-description">Descripción (opcional)
            <textarea id="servicio-description" className="panel-control min-h-28 resize-y" maxLength={500} value={campos.description}
              onChange={(evento) => cambiar("description", evento.target.value)} aria-invalid={!!errores.description}
              aria-describedby={errores.description ? "error-description" : undefined} />
            {errores.description && <span id="error-description" className="text-red-200">{errores.description}</span>}
          </label>
          {campo("price", "Precio (ARS)", { inputMode: "decimal" })}
          {campo("durationMin", "Duración (minutos)", { inputMode: "numeric" })}
        </fieldset>
        {renombre && <div className="rounded-xl border border-amber-300/50 bg-amber-300/10 p-4 text-sm leading-6 text-amber-100">
          <p id="advertencia-renombre">Atención: la validación del combo depende de los nombres exactos de Combo completo, Corte clásico, Barba y Perfilado de cejas. Renombrar este servicio desactiva esa protección en las reservas.</p>
          <label className="mt-3 flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-blue-600" checked={aceptaRenombre}
            disabled={guardando} onChange={(evento) => setAceptaRenombre(evento.target.checked)} aria-describedby="advertencia-renombre" />
            Entiendo el impacto de cambiar este nombre.</label>
        </div>}
        {confirmando && <p role="status" className="rounded-lg border border-line p-4 text-sm">Revisá los valores y confirmá para actualizar «{servicio?.name}».</p>}
        {error && <MensajeError error={error} titulo="No se pudo guardar el servicio" />}
        <div className="flex flex-wrap gap-3">
          <Button key={confirmando ? "confirmar" : "guardar"} type="submit" disabled={guardando || (renombre && !aceptaRenombre)} aria-busy={guardando}>
            {guardando ? "Guardando…" : confirmando ? "Confirmar cambios" : servicio ? "Revisar cambios" : "Crear servicio"}
          </Button>
          <Button variant="secondary" disabled={guardando} onClick={cerrar}>Cerrar formulario</Button>
        </div>
      </form>
    </section>
  );
}
