"use client";

import { useRef, useState } from "react";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { aErrorApi, api, type ErrorApi } from "@/lib/api";
import { consultarBarberosAdmin } from "@/lib/barberos-panel";
import {
  construirBloqueo, describirBloqueo, DIAS_SEMANA, hoyLocal, intervalosParaGuardar, MAX_INTERVALOS,
  normalizarHoraSemanal, semanaModificada, sumarDias, TIPOS_BLOQUEO, validarSemana, type FilaIntervalo, type FormBloqueo,
} from "@/lib/horarios-panel";
import { permisosPanel } from "@/lib/permisos-panel";
import type { AgendaBarbero, BarberoAdmin, BloqueoAgenda, TipoBloqueo } from "@/types/api";

export function HorariosPanel() {
  const { usuario } = useSesion();
  if (!permisosPanel(usuario.role.name).esAdmin) return (
    <MensajeError titulo="Acceso restringido" error={{ message: "Solo ADMIN puede administrar horarios.", detalles: [] }} />
  );
  return <AdministracionHorarios />;
}

function AdministracionHorarios() {
  const { token, usuario, revisarError } = useSesion();
  const [barberId, setBarberId] = useState("");
  const [desde, setDesde] = useState(() => hoyLocal());
  const [aviso, setAviso] = useState<string | null>(null);
  const barberos = useConsulta("barberos-horarios|" + usuario.id, async (signal) => {
    try { return await consultarBarberosAdmin(token, signal); }
    catch (causa) { revisarError(causa); throw causa; }
  });
  const activos = (barberos.datos ?? []).filter((b) => b.active);
  const seleccionado = activos.find((b) => b.id === barberId);
  const agenda = useConsulta(seleccionado ? `agenda|${seleccionado.id}|${desde}` : null, async (signal) => {
    try { return await api.panel.agendaBarbero(token, seleccionado!.id, { from: desde, to: sumarDias(desde, 30) }, { signal }); }
    catch (causa) { revisarError(causa); throw causa; }
  });

  return (
    <section className="space-y-6">
      <div><p className="eyebrow mb-3">Disponibilidad</p><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Horarios</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">Configurá la semana laboral de cada barbero y bloqueá fechas puntuales.</p>
        <details className="mt-2 max-w-xl text-sm leading-6 text-muted"><summary className="min-h-11 cursor-pointer py-3">Cómo configurar un horario</summary><p>Elegí un barbero, agregá intervalos por día, escribí ambas horas (por ejemplo, 09:00 y 13:00) y pulsá Guardar horario. Los días sin intervalos quedan cerrados. También necesita servicios asignados.</p></details></div>
      {aviso && <p role="status" className="panel-success">{aviso}</p>}
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
        <label className="panel-filter" htmlFor="horario-barbero">Barbero
          <select id="horario-barbero" className="panel-control" value={barberId} disabled={!barberos.datos}
            onChange={(e) => { setBarberId(e.target.value); setAviso(null); }}>
            <option value="">{barberos.cargando ? "Cargando barberos…" : "Elegí un barbero"}</option>
            {activos.map((b) => <option key={b.id} value={b.id}>{b.displayName}</option>)}
          </select>
          <span className="text-xs">Solo se listan perfiles activos.</span>
        </label>
        <label className="panel-filter" htmlFor="horario-desde">Bloqueos desde (31 días)
          <input id="horario-desde" type="date" className="panel-control" value={desde} onChange={(e) => e.target.value && setDesde(e.target.value)} />
        </label>
      </div>
      {barberos.error && <MensajeError titulo="No pudimos cargar los barberos" error={barberos.error} onReintentar={barberos.recargar} />}
      {!seleccionado && barberos.datos && <EstadoVacio titulo="Elegí un barbero" descripcion="Vas a ver su horario semanal y los bloqueos de las próximas fechas." />}
      {seleccionado && agenda.cargando && <EstadoCarga mensaje="Cargando horario…" />}
      {seleccionado && agenda.error && <MensajeError titulo="No pudimos cargar el horario" error={agenda.error} onReintentar={agenda.recargar} />}
      {seleccionado && agenda.datos && <AgendaEditable key={`${seleccionado.id}|${agenda.datos.version}|${desde}`}
        barbero={seleccionado} agenda={agenda.datos} recargar={agenda.recargar} avisar={setAviso} />}
    </section>
  );
}

let secuencia = 0;
const nuevaClave = () => "f" + ++secuencia;

function AgendaEditable({ barbero, agenda, recargar, avisar }: {
  barbero: BarberoAdmin; agenda: AgendaBarbero; recargar: () => void; avisar: (mensaje: string | null) => void;
}) {
  const { token, revisarError } = useSesion();
  const [filas, setFilas] = useState<FilaIntervalo[]>(() => agenda.intervals.map((i) => ({ ...i, clave: nuevaClave() })));
  const [mostrarErrores, setMostrarErrores] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const enCurso = useRef(false);
  const normalizadas = filas.map((f) => ({ ...f, start: normalizarHoraSemanal(f.start, "start"), end: normalizarHoraSemanal(f.end, "end") }));
  const validacion = validarSemana(normalizadas);
  const modificada = semanaModificada(agenda.intervals, normalizadas);
  const desactualizada = error?.codigo === "AGENDA_DESACTUALIZADA";

  function cambiar(clave: string, campo: "start" | "end", valor: string) {
    setFilas((x) => x.map((f) => f.clave === clave ? { ...f, [campo]: valor } : f)); setError(null); avisar(null);
  }
  function agregar(weekday: number) {
    setFilas((x) => [...x, { weekday, start: "", end: "", clave: nuevaClave() }]); setError(null); avisar(null);
  }
  function quitar(clave: string) { setFilas((x) => x.filter((f) => f.clave !== clave)); setError(null); avisar(null); }

  async function guardar() {
    if (enCurso.current) return;
    setMostrarErrores(true);
    setFilas(normalizadas);
    if (!validacion.valido || !modificada) return;
    enCurso.current = true; setGuardando(true); setError(null);
    try {
      await api.panel.guardarSemana(token, barbero.id, agenda.version, intervalosParaGuardar(normalizadas));
      avisar(`Horario de ${barbero.displayName} guardado.`);
      recargar();
    } catch (causa) { revisarError(causa); setError(aErrorApi(causa)); }
    finally { enCurso.current = false; setGuardando(false); }
  }

  return (
    <>
      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-labelledby="titulo-semana">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 id="titulo-semana" className="text-xl font-semibold">Semana de {barbero.displayName}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Hora de Argentina. Podés escribir cuatro dígitos, como 0900, o usar 09:00. Podés cargar varios intervalos por día, por ejemplo 09:00–13:00 y 16:00–21:00. Un día sin intervalos queda cerrado.</p></div>
          <details className="text-sm text-muted"><summary className="min-h-11 cursor-pointer py-3">Información del horario</summary><p>Zona: {agenda.timeZone} · Versión {agenda.version}</p></details>
        </div>
        <h3 className="mt-5 text-sm font-semibold">Resumen del borrador · Guardá para aplicar los cambios</h3>
        <dl aria-label="Resumen semanal del borrador" className="schedule-overview mt-3">
          {DIAS_SEMANA.map(({ weekday, nombre }) => {
            const tramos = normalizadas.filter(f => f.weekday === weekday);
            return <div key={weekday}><dt className="text-sm font-semibold">{nombre}</dt><dd className="mt-2 text-sm leading-6 text-muted">{tramos.length ? tramos.map(f => `${f.start || "—"}–${f.end || "—"}`).join(" · ") : "Cerrado"}</dd></div>;
          })}
        </dl>
        <fieldset disabled={guardando} className="mt-6 grid min-w-0 gap-3">
          <legend className="sr-only">Intervalos por día</legend>
          {DIAS_SEMANA.map(({ weekday, nombre }) => {
            const delDia = filas.filter((f) => f.weekday === weekday);
            return <div key={weekday} className="grid min-w-0 gap-3 rounded-xl border border-[#30353F] bg-[#14171D] p-4 md:grid-cols-[120px_minmax(0,1fr)_auto] md:items-start">
              <p className="pt-2 text-sm font-semibold">{nombre}</p>
              <div className="grid min-w-0 gap-2">
                {!delDia.length && <p className="pt-2 text-sm text-muted">Cerrado</p>}
                {delDia.map((f) => {
                  const fallo = mostrarErrores ? validacion.errores[f.clave] : undefined;
                  return <div key={f.clave} className="grid min-w-0 gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <input aria-label={`${nombre}: inicio`} className="panel-control w-24! min-w-0" inputMode="numeric" placeholder="09:00" maxLength={5}
                        value={f.start} aria-invalid={!!fallo} onChange={(e) => cambiar(f.clave, "start", e.target.value)}
                        onBlur={(e) => cambiar(f.clave, "start", normalizarHoraSemanal(e.target.value, "start"))} />
                      <span aria-hidden="true" className="text-muted">–</span>
                      <input aria-label={`${nombre}: fin`} className="panel-control w-24! min-w-0" inputMode="numeric" placeholder="13:00" maxLength={5}
                        value={f.end} aria-invalid={!!fallo} onChange={(e) => cambiar(f.clave, "end", e.target.value)}
                        onBlur={(e) => cambiar(f.clave, "end", normalizarHoraSemanal(e.target.value, "end"))} />
                      <Button variant="secondary" className="min-h-11! px-4! py-2!" onClick={() => quitar(f.clave)} aria-label={`Quitar intervalo de ${nombre}`}>Quitar</Button>
                    </div>
                    {fallo && <span className="text-sm text-red-200">{fallo}</span>}
                  </div>;
                })}
              </div>
              <Button variant="secondary" className="min-h-11! px-4! py-2!" disabled={filas.length >= MAX_INTERVALOS} onClick={() => agregar(weekday)}>Agregar intervalo</Button>
            </div>;
          })}
        </fieldset>
        {mostrarErrores && validacion.generales.map((g) => <p key={g} className="mt-3 text-sm text-red-200">{g}</p>)}
        {mostrarErrores && !validacion.valido && <p role="alert" className="mt-4 text-sm text-red-200">Corregí los intervalos marcados antes de guardar.</p>}
        {error && <MensajeError className="mt-4" error={error} titulo={desactualizada ? "El horario cambió mientras editabas" : "No se pudo guardar el horario"}
          onReintentar={desactualizada ? recargar : undefined} />}
        {desactualizada && <p className="mt-2 text-sm text-muted">Reintentar recarga la última versión y descarta tus cambios sin guardar.</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button disabled={guardando || !modificada || desactualizada} aria-busy={guardando} onClick={() => void guardar()}>{guardando ? "Guardando…" : "Guardar horario"}</Button>
          <Button variant="secondary" disabled={guardando || !modificada}
            onClick={() => { setFilas(agenda.intervals.map((i) => ({ ...i, clave: nuevaClave() }))); setMostrarErrores(false); setError(null); }}>Descartar cambios</Button>
        </div>
      </section>
      <Bloqueos barbero={barbero} agenda={agenda} bloqueado={modificada} recargar={recargar} avisar={avisar} />
    </>
  );
}

function Bloqueos({ barbero, agenda, bloqueado, recargar, avisar }: {
  barbero: BarberoAdmin; agenda: AgendaBarbero; bloqueado: boolean; recargar: () => void; avisar: (mensaje: string | null) => void;
}) {
  const { token, revisarError } = useSesion();
  const [modo, setModo] = useState<FormBloqueo["modo"]>("dias");
  const [desde, setDesde] = useState(agenda.from);
  const [hasta, setHasta] = useState(agenda.from);
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const [kind, setKind] = useState<TipoBloqueo>("TIME_OFF");
  const [reason, setReason] = useState("");
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [eliminar, setEliminar] = useState<BloqueoAgenda | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const enCurso = useRef(false);

  async function ejecutar(accion: () => Promise<unknown>, mensaje: string) {
    if (enCurso.current) return;
    enCurso.current = true; setProcesando(true); setError(null);
    try { await accion(); avisar(mensaje); recargar(); }
    catch (causa) { revisarError(causa); setError(aErrorApi(causa)); }
    finally { enCurso.current = false; setProcesando(false); }
  }
  function crear() {
    const form: FormBloqueo = modo === "dias" ? { modo, desde, hasta, kind, reason } : { modo, fecha: desde, inicio, fin, kind, reason };
    const { datos, error: fallo } = construirBloqueo(form);
    setErrorForm(fallo ?? null);
    if (datos) void ejecutar(() => api.panel.crearBloqueo(token, barbero.id, datos), "Bloqueo creado.");
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-labelledby="titulo-bloqueos">
      <h2 id="titulo-bloqueos" className="text-xl font-semibold">Bloqueos de fechas</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Del {agenda.from} al {agenda.to}. No podés bloquear horarios que ya tengan reservas pendientes.</p>
      {bloqueado && <p role="status" className="mt-4 rounded-lg border border-amber-300/50 bg-amber-300/10 p-4 text-sm text-amber-100">
        Guardá o descartá los cambios del horario semanal antes de modificar bloqueos.</p>}
      {error && <MensajeError className="mt-4" error={error} titulo="No se pudo completar la operación" />}

      <ul className="mt-5 grid gap-2">
        {!agenda.blocks.length && <li className="text-sm text-muted">No hay bloqueos en este rango.</li>}
        {agenda.blocks.map((b) => <li key={b.id} className="rounded-xl border border-[#485268] bg-[#1C2432] p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><p className="font-medium">{TIPOS_BLOQUEO[b.kind]}</p>
              <p className="mt-1 text-muted">{describirBloqueo(b)}</p>
              {b.reason && <p className="mt-1 break-words text-muted">{b.reason}</p>}</div>
            <Button variant="secondary" className="min-h-11! px-4! py-2!" disabled={bloqueado || procesando} onClick={() => { setEliminar(b); setError(null); }}>Eliminar</Button>
          </div>
          {eliminar?.id === b.id && <div role="group" aria-label="Confirmar eliminación del bloqueo" className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <span>¿Eliminar este bloqueo? El horario vuelve a estar disponible.</span>
            <Button disabled={procesando} onClick={() => void ejecutar(() => api.panel.eliminarBloqueo(token, barbero.id, b.id), "Bloqueo eliminado.")}>Confirmar</Button>
            <Button variant="secondary" disabled={procesando} onClick={() => setEliminar(null)}>Volver</Button>
          </div>}
        </li>)}
      </ul>

      <fieldset disabled={bloqueado || procesando} className="mt-6 grid min-w-0 gap-4 border-t border-line pt-5 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold">Nuevo bloqueo</legend>
        <label className="panel-filter" htmlFor="bloqueo-modo">Alcance
          <select id="bloqueo-modo" className="panel-control" value={modo} onChange={(e) => setModo(e.target.value === "horas" ? "horas" : "dias")}>
            <option value="dias">Días completos</option><option value="horas">Franja horaria de un día</option>
          </select>
        </label>
        <label className="panel-filter" htmlFor="bloqueo-tipo">Tipo
          <select id="bloqueo-tipo" className="panel-control" value={kind} onChange={(e) => setKind(e.target.value as TipoBloqueo)}>
            {Object.entries(TIPOS_BLOQUEO).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <label className="panel-filter" htmlFor="bloqueo-desde">{modo === "dias" ? "Desde" : "Fecha"}
          <input id="bloqueo-desde" type="date" className="panel-control" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </label>
        {modo === "dias"
          ? <label className="panel-filter" htmlFor="bloqueo-hasta">Hasta (inclusive)
            <input id="bloqueo-hasta" type="date" className="panel-control" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
          : <div className="grid grid-cols-2 gap-3">
            <label className="panel-filter" htmlFor="bloqueo-inicio">Desde<input id="bloqueo-inicio" type="time" className="panel-control" value={inicio} onChange={(e) => setInicio(e.target.value)} /></label>
            <label className="panel-filter" htmlFor="bloqueo-fin">Hasta<input id="bloqueo-fin" type="time" className="panel-control" value={fin} onChange={(e) => setFin(e.target.value)} /></label>
          </div>}
        <label className="panel-filter sm:col-span-2" htmlFor="bloqueo-motivo">Motivo (opcional)
          <input id="bloqueo-motivo" className="panel-control" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {errorForm && <p role="alert" className="text-sm text-red-200 sm:col-span-2">{errorForm}</p>}
        <div className="sm:col-span-2"><Button aria-busy={procesando} onClick={crear}>{procesando ? "Guardando…" : "Crear bloqueo"}</Button></div>
      </fieldset>
    </section>
  );
}
