"use client";

import { useRef, useState } from "react";
import { AsignarServicios } from "@/components/panel/AsignarServicios";
import { FormularioBarbero } from "@/components/panel/FormularioBarbero";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { Button, EnlaceBoton } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { aErrorApi, api, type ErrorApi } from "@/lib/api";
import { consultarBarberosAdmin, filtrarBarberos } from "@/lib/barberos-panel";
import { permisosPanel } from "@/lib/permisos-panel";
import type { BarberoAdmin } from "@/types/api";

type Edicion = { tipo: "nuevo" } | { tipo: "editar" | "servicios"; barbero: BarberoAdmin } | null;
type Estado = "todos" | "activos" | "inactivos";

/** El backend autoriza cada petición; este guard evita montar consultas para BARBER. */
export function BarberosPanel() {
  const { usuario } = useSesion();
  if (!permisosPanel(usuario.role.name).esAdmin) return (
    <MensajeError titulo="Acceso restringido" error={{ message: "Solo ADMIN puede administrar barberos.", detalles: [] }} />
  );
  return <AdministracionBarberos />;
}

function AdministracionBarberos() {
  const { token, usuario, revisarError } = useSesion();
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<Estado>("todos");
  const [edicion, setEdicion] = useState<Edicion>(null);
  const [confirmacion, setConfirmacion] = useState<BarberoAdmin | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<ErrorApi | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [versionAsignados, setVersionAsignados] = useState(0);
  const enCurso = useRef(false);
  const barberos = useConsulta("barberos-admin|" + usuario.id, async (signal) => {
    try { return await consultarBarberosAdmin(token, signal); }
    catch (causa) { revisarError(causa); throw causa; }
  });
  const visibles = filtrarBarberos(barberos.datos ?? [], busqueda, estado);
  const ocupado = procesando || edicion !== null;

  function abrir(nueva: Edicion) { setEdicion(nueva); setConfirmacion(null); setAviso(null); setErrorAccion(null); }
  function terminado(mensaje: string) {
    setEdicion(null); setConfirmacion(null); setAviso(mensaje);
    setVersionAsignados((v) => v + 1); barberos.recargar();
  }

  async function cambiarEstado() {
    if (!confirmacion || enCurso.current) return;
    enCurso.current = true; setProcesando(true); setErrorAccion(null);
    try {
      if (confirmacion.active) {
        await api.panel.desactivarBarbero(token, confirmacion.id);
        terminado(`Perfil de ${confirmacion.displayName} desactivado. Ya no recibe reservas nuevas.`);
      } else {
        await api.panel.editarBarbero(token, confirmacion.id, { active: true });
        terminado(`Perfil de ${confirmacion.displayName} activado. Revisá sus servicios y horario.`);
      }
    } catch (causa) { revisarError(causa); setErrorAccion(aErrorApi(causa)); }
    finally { enCurso.current = false; setProcesando(false); }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="eyebrow mb-3">Equipo</p><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Barberos</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">Gestioná los perfiles, su estado y los servicios que ofrece cada barbero.</p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">Desactivar retira al barbero del catálogo y de nuevas reservas. Su perfil se conserva en Todos e Inactivos para consultar el historial. Elegí Activos para ocultar los desactivados.</p></div>
        <Button onClick={() => abrir({ tipo: "nuevo" })} disabled={ocupado}>Nuevo barbero</Button>
      </div>
      {aviso && <div className="space-y-3"><p role="status" className="panel-success">{aviso}</p>
        <p className="text-sm text-muted">Para recibir reservas necesita cuenta y perfil activos, servicios asignados y semana laboral guardada.</p>
        <EnlaceBoton href="/panel/horarios" variant="secondary">Configurar horarios del barbero</EnlaceBoton></div>}
      {edicion && <p role="status" className="text-sm text-muted">Para activar o desactivar un barbero, terminá o cerrá primero el formulario abierto.</p>}
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
        <label className="panel-filter" htmlFor="buscar-barbero">Buscar por nombre
          <input id="buscar-barbero" type="search" className="panel-control" placeholder="Ej.: Facu" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        <label className="panel-filter" htmlFor="estado-barberos">Estado
          <select id="estado-barberos" className="panel-control" value={estado} onChange={(e) => setEstado(e.target.value as Estado)}>
            <option value="todos">Todos</option><option value="activos">Activos</option><option value="inactivos">Inactivos</option>
          </select>
        </label>
      </div>

      {edicion?.tipo === "nuevo" && <FormularioBarbero barberos={barberos.datos ?? []} alGuardar={terminado}
        alCrear={(barbero) => { setBusqueda(""); setEstado("todos"); setEdicion({ tipo: "servicios", barbero }); setAviso(`Perfil de ${barbero.displayName} creado. Paso 2: asigná sus servicios. Paso 3: configurá sus horarios.`); barberos.recargar(); }}
        cerrar={() => setEdicion(null)} alProcesar={setProcesando} />}

      {barberos.cargando && <EstadoCarga mensaje="Cargando barberos…" />}
      {barberos.error && <MensajeError titulo="No pudimos cargar los barberos" error={barberos.error}
        onReintentar={[401, 403].includes(barberos.error.estado) ? undefined : barberos.recargar} />}
      {barberos.datos && <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">{visibles.length} perfiles{busqueda ? " que coinciden con la búsqueda" : ""}</p>
          <Button variant="secondary" onClick={barberos.recargar} disabled={ocupado}>Actualizar listado</Button>
        </div>
        {!visibles.length && <EstadoVacio titulo={busqueda ? "Sin coincidencias" : "No hay perfiles"} descripcion={busqueda ? "Probá con otro nombre." : "Creá una cuenta y su perfil con el botón Nuevo barbero."} />}
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          {visibles.map((barbero) => <article key={barbero.id} data-active={barbero.active} className="panel-catalog-card min-w-0 rounded-xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 break-words text-lg font-semibold">{barbero.displayName}</h2>
              {barbero.active
                ? <span className="shrink-0 rounded-full border border-emerald-300/40 px-3 py-1 text-xs text-emerald-200">Activo</span>
                : <span className="shrink-0 rounded-full border border-line px-3 py-1 text-xs text-muted">Inactivo</span>}
            </div>
            <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-muted">{barbero.bio || "Sin biografía."}</p>
            <ServiciosAsignados barbero={barbero} version={versionAsignados} />

            {edicion?.tipo === "editar" && edicion.barbero.id === barbero.id &&
              <FormularioBarbero barbero={barbero} barberos={[]} alGuardar={terminado} cerrar={() => setEdicion(null)} alProcesar={setProcesando} />}
            {edicion?.tipo === "servicios" && edicion.barbero.id === barbero.id &&
              <AsignarServicios barbero={barbero} alGuardar={terminado} cerrar={() => setEdicion(null)} alProcesar={setProcesando} />}

            <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-4">
              <Button variant="secondary" disabled={ocupado} onClick={() => abrir({ tipo: "editar", barbero })}>Editar {barbero.displayName}</Button>
              {barbero.active && <Button variant="secondary" disabled={ocupado} onClick={() => abrir({ tipo: "servicios", barbero })}>Servicios</Button>}
              <Button variant="secondary" className={barbero.active ? "panel-action-danger" : ""} disabled={ocupado} onClick={() => { setConfirmacion(barbero); setErrorAccion(null); setAviso(null); }}>
                {barbero.active ? "Desactivar barbero" : "Activar barbero"}</Button>
            </div>
            {confirmacion?.id === barbero.id && <div role="group" aria-label={(barbero.active ? "Confirmar desactivación de " : "Confirmar activación de ") + barbero.displayName}
              className="mt-4 rounded-xl border border-amber-300/50 p-4">
              <p className="text-sm leading-6">{barbero.active
                ? <>¿Desactivar a «{barbero.displayName}»? Dejará de aparecer en el sitio y no recibirá reservas. Si tiene reservas pendientes, tendrás que resolverlas antes.</>
                : <>¿Activar a «{barbero.displayName}»? Volverá a aparecer en el sitio con sus servicios y horario vigentes.</>}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button disabled={procesando} aria-busy={procesando} onClick={() => void cambiarEstado()}>
                  {barbero.active ? (procesando ? "Desactivando…" : "Confirmar desactivación") : (procesando ? "Activando…" : "Confirmar activación")}</Button>
                <Button variant="secondary" disabled={procesando} onClick={() => { setConfirmacion(null); setErrorAccion(null); }}>Volver</Button>
              </div>
              {errorAccion && <MensajeError error={errorAccion} titulo={barbero.active ? "No se pudo desactivar" : "No se pudo activar"} className="mt-4" />}
              {errorAccion?.codigo === "TURNOS_AFECTADOS" && <div className="mt-2 space-y-2"><p className="text-sm text-muted">Revisá la agenda y resolvé las reservas pendientes antes de volver a intentar la baja. No se modificó el estado del profesional.</p><EnlaceBoton href="/panel/agenda" variant="secondary">Ir a la agenda</EnlaceBoton></div>}
            </div>}
          </article>)}
        </div>
      </>}
    </section>
  );
}

function ServiciosAsignados({ barbero, version }: { barbero: BarberoAdmin; version: number }) {
  const asignados = useConsulta(barbero.active ? `asignados|${barbero.id}|${version}` : null,
    (signal) => api.barberos.servicios(barbero.id, { signal }));
  return (
    <div className="mt-4">
      <p className="text-xs text-muted">Servicios asignados</p>
      {!barbero.active ? <p className="mt-2 text-sm text-muted">Se muestran cuando el perfil está activo.</p>
        : asignados.cargando ? <p className="mt-2 text-sm text-muted">Cargando…</p>
          : asignados.error ? <p className="mt-2 text-sm text-red-200">No se pudieron cargar: {asignados.error.message}</p>
            : !asignados.datos?.length ? <p className="mt-2 text-sm text-amber-100">Sin servicios asignados: no recibe reservas.</p>
              : <ul className="mt-2 flex flex-wrap gap-2">{asignados.datos.map((s) =>
                <li key={s.id} className="rounded-full border border-[#485268] bg-[#1C2432] px-3 py-1 text-xs">{s.name}</li>)}</ul>}
    </div>
  );
}
