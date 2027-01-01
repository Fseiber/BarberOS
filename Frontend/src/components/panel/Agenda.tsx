"use client";

import { useState } from "react";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { CalendarioSemana } from "@/components/panel/CalendarioSemana";
import { DetalleTurnoAgenda } from "@/components/panel/DetalleTurnoAgenda";
import { NuevoTurno } from "@/components/panel/NuevoTurno";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { ESTADOS_TURNO } from "@/components/ui/EtiquetaEstado";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { api } from "@/lib/api";
import { agruparTurnos, consultarProximosPanel, consultarSemanaPanel, diasDeSemana, lunesDeSemana, proximosFueraDeSemana } from "@/lib/agenda-semanal";
import { permisosPanel } from "@/lib/permisos-panel";
import { etiquetaFecha, fechaHoraLocal, fechaLocal, horaLocal, sumarDias } from "@/lib/reservas";
import type { EstadoTurno, TurnoInterno, TurnoPublico } from "@/types/api";

export function Agenda() {
  const { token, usuario, revisarError } = useSesion();
  const { esAdmin } = permisosPanel(usuario.role.name);
  const [fecha, setFecha] = useState(() => fechaLocal());
  const [estado, setEstado] = useState<EstadoTurno | "">("");
  const [barbero, setBarbero] = useState("");
  const [seleccionado, setSeleccionado] = useState<TurnoInterno | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const inicio = lunesDeSemana(fecha);
  const dias = diasDeSemana(inicio);
  const hoy = fechaLocal();

  const agenda = useConsulta(`${usuario.id}|${esAdmin}|${inicio}|${estado}|${esAdmin ? barbero : ""}`, async (signal) => {
    try {
      return await consultarSemanaPanel({ token, esAdmin, inicio, estado, barbero, signal });
    } catch (error) { revisarError(error); throw error; }
  });
  // La semana mostrada puede no incluir turnos ya reservados (un domingo, la semana actual termina hoy).
  const proximos = useConsulta(`proximos|${usuario.id}|${esAdmin}|${esAdmin ? barbero : ""}`, async (signal) => {
    try { return await consultarProximosPanel({ token, esAdmin, barbero, signal }); }
    catch (error) { revisarError(error); throw error; }
  });
  const fuera = proximosFueraDeSemana(proximos.datos ?? [], dias);
  const proximoPropio = !esAdmin ? [...(proximos.datos ?? [])].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] : undefined;
  const barberos = useConsulta(esAdmin ? `equipo|${usuario.id}` : null, (signal) => api.barberos.listar({ limite: 100 }, { signal }));
  const agrupados = agruparTurnos(dias, agenda.datos?.datos ?? []);
  const opciones = new Map((barberos.datos?.datos ?? []).map((b) => [b.id, b.displayName]));
  agenda.datos?.datos.forEach((turno) => opciones.set(turno.barber.id, turno.barber.displayName));

  function elegirFecha(valor: string) { setSeleccionado(null); setFecha(valor); setAviso(null); }
  function actualizar() { setSeleccionado(null); agenda.recargar(); proximos.recargar(); }
  function operacionExitosa() { actualizar(); setAviso("Turno actualizado. La agenda se volvió a consultar."); }
  function turnoCreado(turno: TurnoPublico) {
    setCreando(false); setSeleccionado(null);
    setFecha(fechaLocal(new Date(turno.startsAt))); agenda.recargar(); proximos.recargar();
    setAviso(`Turno creado: ${turno.clientName} con ${turno.barber.displayName}, ${fechaHoraLocal(turno.startsAt)} h. La agenda se volvió a consultar.`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="eyebrow mb-3">{esAdmin ? "Vista del local" : "Solo tus turnos"}</p><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{esAdmin ? "Agenda semanal" : "Mi agenda semanal"}</h1><p className="mt-3 text-sm leading-6 text-muted">Del {etiquetaFecha(inicio)} al {etiquetaFecha(dias[6])} · Hora de Argentina</p></div>
        <div className="flex flex-wrap gap-3">
          {esAdmin && <Button className="public-primary" onClick={() => { setCreando(true); setSeleccionado(null); setAviso(null); }} disabled={creando}>Nuevo turno</Button>}
          <Button variant="secondary" className="public-secondary" onClick={actualizar} disabled={agenda.cargando}>Actualizar agenda</Button>
        </div>
      </div>
      {!esAdmin && <section aria-labelledby="barber-proximo" className="barber-next mt-6">
        <p className="text-sm text-muted">Hoy · {etiquetaFecha(hoy, true)}</p>
        <h2 id="barber-proximo" className="mt-3 text-xl font-semibold">Tu próximo turno</h2>
        {proximos.cargando ? <p className="mt-3 text-sm text-muted">Consultando tus turnos…</p>
          : proximos.error ? <MensajeError error={proximos.error} titulo="No pudimos consultar tu próximo turno" onReintentar={proximos.recargar} className="mt-3" />
          : proximoPropio ? <div className="mt-4">
            <p className="text-2xl font-semibold">{horaLocal(proximoPropio.startsAt)} h <span className="text-sm font-normal text-muted">· {etiquetaFecha(fechaLocal(new Date(proximoPropio.startsAt)))}</span></p>
            <p className="mt-2 font-medium">{proximoPropio.clientName}</p>
            <p className="mt-2 text-sm leading-6 text-muted">{proximoPropio.services.map(s => s.name).join(" + ")}</p>
            <Button variant="secondary" className="mt-4" onClick={() => { elegirFecha(fechaLocal(new Date(proximoPropio.startsAt))); }}>Ver ese día</Button>
          </div> : <p className="mt-3 text-sm text-muted">No hay turnos pendientes en los próximos siete días.</p>}
      </section>}
      <div className="panel-week-controls">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" className="public-secondary px-3" aria-label="Semana anterior" onClick={() => elegirFecha(sumarDias(fecha, -7))}>←</Button>
          <Button variant="secondary" className="public-secondary px-3" aria-label="Semana siguiente" onClick={() => elegirFecha(sumarDias(fecha, 7))}>→</Button>
          <Button variant="secondary" className="public-secondary" onClick={() => elegirFecha(fechaLocal())}>Semana actual</Button>
        </div>
        <label className="panel-filter">Ir a fecha<input className="panel-control" type="date" value={fecha} onChange={(e) => e.target.value && elegirFecha(e.target.value)} /></label>
        <label className="panel-filter">Estado<select className="panel-control" value={estado} onChange={(e) => { setSeleccionado(null); setEstado(e.target.value as EstadoTurno | ""); setAviso(null); }}>
          <option value="">Todos</option>{(Object.keys(ESTADOS_TURNO) as EstadoTurno[]).map((valor) => <option key={valor} value={valor}>{ESTADOS_TURNO[valor].texto}</option>)}
        </select></label>
        {esAdmin && <label className="panel-filter">Barbero<select className="panel-control" value={barbero} onChange={(e) => { setSeleccionado(null); setBarbero(e.target.value); setAviso(null); }}>
          <option value="">Todos</option>{Array.from(opciones).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </select></label>}
      </div>
      {aviso && <p role="status" className="panel-success mb-5">{aviso}</p>}
      {fuera.length > 0 && (
        <section aria-labelledby="proximos-fuera" className="mb-5 rounded-xl border border-[#6488D0] bg-[#1B2D50] p-4 text-sm">
          <h2 id="proximos-fuera" className="font-semibold">{fuera.length === 1 ? "Hay 1 turno próximo fuera de esta semana" : `Hay ${fuera.length} turnos próximos fuera de esta semana`}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {fuera.slice(0, 6).map((turno) => <li key={turno.id}>
              <button type="button" className="min-h-11 rounded-lg border border-[#91B5FF] px-3 py-2 text-left hover:bg-[#24407A]"
                onClick={() => elegirFecha(fechaLocal(new Date(turno.startsAt)))}>
                <span className="capitalize">{etiquetaFecha(fechaLocal(new Date(turno.startsAt)))}</span> · {horaLocal(turno.startsAt)} h
                {esAdmin && <span className="text-muted"> · {turno.barber.displayName}</span>}
              </button>
            </li>)}
          </ul>
          {fuera.length > 6 && <p className="mt-2 text-xs text-muted">Y {fuera.length - 6} más. Usá las flechas para cambiar de semana.</p>}
        </section>
      )}
      {esAdmin && creando && <NuevoTurno alCrear={turnoCreado} cerrar={() => setCreando(false)} />}
      {esAdmin && barberos.error && <MensajeError error={barberos.error} titulo="No pudimos cargar el filtro de barberos" onReintentar={barberos.recargar} className="mb-5" />}
      {agenda.cargando && <EstadoCarga mensaje="Cargando agenda semanal…" />}
      {agenda.error && <MensajeError error={{
        codigo: agenda.error.codigo,
        message: agenda.error.estado === 403 ? "No tenés permisos para consultar esta agenda."
          : agenda.error.codigo === "PERFIL_NO_ENCONTRADO" ? "Tu cuenta no tiene un perfil de barbero asociado." : agenda.error.message,
        detalles: agenda.error.detalles,
      }} titulo="No pudimos cargar la agenda" onReintentar={[401, 403].includes(agenda.error.estado) ? undefined : agenda.recargar} />}
      {agenda.datos && (
        <div>
          <p className="mb-4 text-sm text-muted">{agenda.datos.datos.length} turnos esta semana · Elegí un turno para ver el detalle.</p>
          <CalendarioSemana dias={dias} hoy={hoy} seleccion={fecha} turnos={agrupados} seleccionar={elegirFecha} abrir={setSeleccionado} />
          {agenda.datos.datos.length === 0 && <div className="mt-5"><EstadoVacio titulo="No hay turnos esta semana" descripcion="Podés cambiar de semana o quitar los filtros." /></div>}
        </div>
      )}
      {seleccionado && agenda.datos && <DetalleTurnoAgenda key={seleccionado.id} turno={seleccionado} token={token} esAdmin={esAdmin} ahora={agenda.datos.ahora} alActualizar={operacionExitosa} revisarError={revisarError} cerrar={() => setSeleccionado(null)} />}
    </div>
  );
}
