"use client";

import { useRef, useState } from "react";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { aErrorApi, api, type ErrorApi } from "@/lib/api";
import { formatearPrecio } from "@/lib/formato";
import { consultarServiciosActivos } from "@/lib/servicios-panel";
import type { BarberoAdmin, Servicio } from "@/types/api";

/** PUT /api/barbers/:id/services reemplaza la lista completa con los servicios activos marcados. */
export function AsignarServicios({ barbero, alGuardar, cerrar, alProcesar }: {
  barbero: BarberoAdmin; alGuardar: (mensaje: string) => void; cerrar: () => void; alProcesar: (valor: boolean) => void;
}) {
  const datos = useConsulta("asignar|" + barbero.id, async (signal) => {
    const [catalogo, asignados] = await Promise.all([
      consultarServiciosActivos(signal), api.barberos.servicios(barbero.id, { signal }),
    ]);
    return { catalogo, asignados: asignados.map((s) => s.id) };
  });
  return (
    <section className="my-6 rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-labelledby={"titulo-asignar-" + barbero.id}>
      <h2 id={"titulo-asignar-" + barbero.id} className="text-xl font-semibold">Servicios de {barbero.displayName}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Marcá los servicios que ofrece. Solo se listan servicios activos.</p>
      {datos.cargando && <EstadoCarga mensaje="Cargando servicios…" />}
      {datos.error && <MensajeError className="mt-4" titulo="No pudimos cargar los servicios" error={datos.error} onReintentar={datos.recargar} />}
      {datos.datos && <Seleccion barbero={barbero} catalogo={datos.datos.catalogo} iniciales={datos.datos.asignados}
        alGuardar={alGuardar} cerrar={cerrar} alProcesar={alProcesar} />}
      {!datos.datos && <Button variant="secondary" className="mt-4" onClick={cerrar}>Cerrar</Button>}
    </section>
  );
}

function Seleccion({ barbero, catalogo, iniciales, alGuardar, cerrar, alProcesar }: {
  barbero: BarberoAdmin; catalogo: Servicio[]; iniciales: string[];
  alGuardar: (mensaje: string) => void; cerrar: () => void; alProcesar: (valor: boolean) => void;
}) {
  const { token, revisarError } = useSesion();
  const [elegidos, setElegidos] = useState<string[]>(iniciales);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const enCurso = useRef(false);
  const sinCambios = elegidos.length === iniciales.length && elegidos.every((id) => iniciales.includes(id));

  async function guardar() {
    if (enCurso.current || sinCambios) return;
    enCurso.current = true; setGuardando(true); alProcesar(true); setError(null);
    try {
      const ids = catalogo.filter((s) => elegidos.includes(s.id)).map((s) => s.id);
      await api.panel.asignarServicios(token, barbero.id, ids);
      alGuardar(`Servicios de ${barbero.displayName} actualizados.`);
    } catch (causa) { revisarError(causa); setError(aErrorApi(causa)); }
    finally { enCurso.current = false; setGuardando(false); alProcesar(false); }
  }

  return (
    <div className="mt-5 space-y-5">
      <fieldset disabled={guardando} className="grid gap-2 sm:grid-cols-2">
        <legend className="sr-only">Servicios disponibles</legend>
        {catalogo.map((s) => <label key={s.id} className="flex min-h-12 items-center gap-3 rounded-lg border border-[#414858] bg-[#14171D] px-4 py-3 text-sm">
          <input type="checkbox" className="size-5 shrink-0 accent-blue-600" checked={elegidos.includes(s.id)}
            onChange={(e) => setElegidos((x) => e.target.checked ? [...x, s.id] : x.filter((id) => id !== s.id))} />
          <span className="min-w-0 flex-1 break-words">{s.name}</span>
          <span className="shrink-0 text-xs text-muted">{formatearPrecio(s.price)} · {s.durationMin} min</span>
        </label>)}
      </fieldset>
      {!elegidos.length && <p className="text-sm text-amber-100">Sin servicios, el barbero no podrá recibir reservas.</p>}
      {error && <MensajeError error={error} titulo="No se pudieron asignar los servicios" />}
      <div className="flex flex-wrap gap-3">
        <Button disabled={guardando || sinCambios} aria-busy={guardando} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar servicios"}</Button>
        <Button variant="secondary" disabled={guardando} onClick={cerrar}>Cerrar</Button>
      </div>
    </div>
  );
}
