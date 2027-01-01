"use client";

import { useRef, useState } from "react";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { FormularioServicio } from "@/components/panel/FormularioServicio";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { aErrorApi, api, ErrorApi } from "@/lib/api";
import { formatearPrecio } from "@/lib/formato";
import { permisosPanel } from "@/lib/permisos-panel";
import { buscarServicios, consultarServiciosActivos, consultarServiciosInactivos } from "@/lib/servicios-panel";
import type { Servicio } from "@/types/api";

/** El proveedor verifica la identidad. Este guard evita montar consultas y acciones para BARBER. */
export function ServiciosPanel() {
  const { usuario } = useSesion();
  if (!permisosPanel(usuario.role.name).esAdmin) return (
    <MensajeError titulo="Acceso restringido" error={{ message: "Solo ADMIN puede administrar servicios.", detalles: [] }} />
  );
  return <AdministracionServicios />;
}

function AdministracionServicios() {
  const { token, usuario, revisarError } = useSesion();
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<"activos" | "inactivos">("activos");
  const [formulario, setFormulario] = useState<Servicio | "nuevo" | null>(null);
  const [confirmacion, setConfirmacion] = useState<Servicio | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<ErrorApi | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const enCurso = useRef(false);
  const activos = estado === "activos";
  const catalogo = useConsulta("servicios-admin|" + estado + "|" + usuario.id, async (signal) => {
    try { return activos ? await consultarServiciosActivos(signal) : await consultarServiciosInactivos(token, signal); }
    catch (causa) { revisarError(causa); throw causa; }
  });
  const visibles = buscarServicios(catalogo.datos ?? [], busqueda);

  function abrir(servicio: Servicio | "nuevo") {
    setFormulario(servicio); setConfirmacion(null); setAviso(null); setErrorAccion(null);
  }
  function guardado(mensaje: string) {
    setFormulario(null); setConfirmacion(null); setAviso(mensaje); catalogo.recargar();
  }
  async function cambiarEstado() {
    if (!confirmacion || enCurso.current) return;
    enCurso.current = true; setProcesando(true); setErrorAccion(null);
    try {
      if (confirmacion.active) {
        await api.panel.desactivarServicio(token, confirmacion.id);
        guardado("Servicio desactivado correctamente. Las reservas existentes se conservan.");
      } else {
        await api.panel.activarServicio(token, confirmacion.id);
        guardado("Servicio activado correctamente. Vuelve a mostrarse en el catálogo público.");
      }
    } catch (causa) { revisarError(causa); setErrorAccion(aErrorApi(causa)); }
    finally { enCurso.current = false; setProcesando(false); }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="eyebrow mb-3">Catálogo del local</p><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Servicios</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">Gestioná los precios, las duraciones y la información del catálogo.</p></div>
        <Button onClick={() => abrir("nuevo")} disabled={procesando}>Nuevo servicio</Button>
      </div>
      {aviso && <p role="status" className="panel-success">{aviso}</p>}
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
        <label className="panel-filter" htmlFor="buscar-servicio">Buscar por nombre
          <input id="buscar-servicio" type="search" className="panel-control" placeholder="Ej.: Corte clásico" value={busqueda} onChange={(evento) => setBusqueda(evento.target.value)} />
        </label>
        <label className="panel-filter" htmlFor="estado-servicios">Estado
          <select id="estado-servicios" className="panel-control" value={estado} disabled={procesando} onChange={(evento) => { setEstado(evento.target.value === "inactivos" ? "inactivos" : "activos"); setFormulario(null); setConfirmacion(null); setErrorAccion(null); }}>
            <option value="activos">Activos</option><option value="inactivos">Inactivos</option>
          </select>
        </label>
      </div>
      {formulario && <FormularioServicio key={formulario === "nuevo" ? "nuevo" : formulario.id} servicio={formulario === "nuevo" ? undefined : formulario}
        token={token} revisarError={revisarError} alGuardar={guardado} cerrar={() => setFormulario(null)} alProcesar={setProcesando} />}
      {(
        <>
          {catalogo.cargando && <EstadoCarga mensaje="Cargando servicios…" />}
          {catalogo.error && <MensajeError titulo="No pudimos cargar los servicios" error={catalogo.error}
            onReintentar={[401, 403].includes(catalogo.error.estado) ? undefined : catalogo.recargar} />}
          {catalogo.datos && <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">{visibles.length} servicios {activos ? "activos" : "inactivos"}{busqueda ? " que coinciden con la búsqueda" : ""}</p>
              <Button variant="secondary" onClick={catalogo.recargar} disabled={procesando || formulario !== null}>Actualizar listado</Button>
            </div>
            {!visibles.length && <EstadoVacio titulo={busqueda ? "Sin coincidencias" : activos ? "No hay servicios activos" : "No hay servicios inactivos"}
              descripcion={busqueda ? "Probá con otro nombre." : activos ? "Podés agregar el primer servicio con el botón Nuevo servicio." : "Los servicios que desactives aparecerán acá para volver a activarlos."} />}
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              {visibles.map((servicio) => <article key={servicio.id} data-active={servicio.active} className="panel-catalog-card min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 break-words text-lg font-semibold">{servicio.name}</h2>
                  {servicio.active
                    ? <span className="shrink-0 rounded-full border border-emerald-300/40 px-3 py-1 text-xs text-emerald-200">Activo</span>
                    : <span className="shrink-0 rounded-full border border-line px-3 py-1 text-xs text-muted">Inactivo</span>}
                </div>
                <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-muted">{servicio.description || "Sin descripción."}</p>
                <dl className="my-4 flex flex-wrap gap-x-8 gap-y-3">
                  <div><dt className="text-xs text-muted">Precio (ARS)</dt><dd className="mt-1 text-xl font-semibold text-accent">{formatearPrecio(servicio.price)}</dd></div>
                  <div><dt className="text-xs text-muted">Duración</dt><dd className="mt-1 font-medium">{servicio.durationMin} minutos</dd></div>
                </dl>
                <div className="flex flex-wrap gap-3 border-t border-line pt-4">
                  {servicio.active && <Button variant="secondary" onClick={() => abrir(servicio)} disabled={procesando}>Editar {servicio.name}</Button>}
                  <Button variant="secondary" className={servicio.active ? "panel-action-danger" : ""} disabled={procesando || formulario !== null} onClick={() => { setConfirmacion(servicio); setErrorAccion(null); setAviso(null); }}>
                    {servicio.active ? "Desactivar" : "Activar"} {servicio.name}</Button>
                </div>
                {confirmacion?.id === servicio.id && <div role="group" aria-label={(servicio.active ? "Confirmar desactivación de " : "Confirmar activación de ") + servicio.name} className="mt-4 rounded-xl border border-amber-300/50 p-4">
                  <p className="text-sm leading-6">{servicio.active
                    ? <>¿Desactivar «{servicio.name}»? Dejará de ofrecerse en el catálogo público. Podrás volver a activarlo desde el filtro Inactivos.</>
                    : <>¿Activar «{servicio.name}»? Volverá a ofrecerse en el catálogo público con su precio y duración actuales.</>}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button key="confirmar-baja" disabled={procesando} aria-busy={procesando} onClick={() => void cambiarEstado()}>
                      {servicio.active ? (procesando ? "Desactivando…" : "Confirmar desactivación") : (procesando ? "Activando…" : "Confirmar activación")}</Button>
                    <Button variant="secondary" disabled={procesando} onClick={() => { setConfirmacion(null); setErrorAccion(null); }}>Volver</Button>
                  </div>
                  {errorAccion && <MensajeError error={errorAccion} titulo={servicio.active ? "No se pudo desactivar" : "No se pudo activar"} className="mt-4" />}
                </div>}
              </article>)}
            </div>
          </>}
        </>
      )}
    </section>
  );
}
