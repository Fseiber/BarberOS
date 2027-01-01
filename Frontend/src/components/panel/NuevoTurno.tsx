"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { aErrorApi, api, generarClaveIdempotencia } from "@/lib/api";
import { consultarDia, invalidarDisponibilidad } from "@/lib/disponibilidad-reservas";
import { formatearDuracion, formatearPrecio } from "@/lib/formato";
import { etiquetaFecha, fechaHoraLocal, fechasReservables, horaLocal, MAX_NOMBRE, MAX_NOTAS, MAX_SERVICIOS } from "@/lib/reservas";
import { cambiarSeleccion, totalSeleccion } from "@/lib/seleccion-servicios";
import { consultarServiciosActivos } from "@/lib/servicios-panel";
import {
  armarTurno, horarioOfrecido, interpretarErrorTurno, ofreceTodos, ordenarSeleccion,
  type ClienteTurno, type ErroresCliente,
} from "@/lib/turno-manual";
import type { TurnoPublico } from "@/types/api";

const opcion = "flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-lg border border-[#414858] bg-[#14171D] px-4 py-3 text-sm has-[:checked]:border-[#91B5FF] has-[:checked]:bg-[#1B2D50] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50";

/** Turno manual desde la agenda (solo ADMIN): servicios → barbero → fecha → horario → cliente. */
export function NuevoTurno({ alCrear, cerrar }: { alCrear: (turno: TurnoPublico) => void; cerrar: () => void }) {
  const { token, revisarError } = useSesion();
  const [versionCatalogo, setVersionCatalogo] = useState(0);
  const [versionHorarios, setVersionHorarios] = useState(0);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [avisoSeleccion, setAvisoSeleccion] = useState<string | null>(null);
  const [barberId, setBarberId] = useState<string | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [cliente, setCliente] = useState<ClienteTurno>({ nombre: "", telefono: "", notas: "" });
  const [errores, setErrores] = useState<ErroresCliente>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // La clave de idempotencia se reutiliza mientras se reenvíen exactamente los mismos datos.
  const [solicitud, setSolicitud] = useState<{ huella: string; clave: string } | null>(null);
  const enviandoRef = useRef(false);
  const fechas = fechasReservables();

  const catalogo = useConsulta("nuevo-turno|" + versionCatalogo, async (signal) => {
    const [servicios, barberos] = await Promise.all([
      consultarServiciosActivos(signal), api.barberos.listar({ limite: 100 }, { signal }),
    ]);
    const conServicios = await Promise.all(barberos.datos.map(async (b) => ({
      ...b, servicios: await api.barberos.servicios(b.id, { signal }).catch(() => null),
    })));
    return { servicios, barberos: conServicios };
  });
  const servicios = catalogo.datos?.servicios ?? [];
  const serviceIds = ordenarSeleccion(servicios, elegidos);
  const barbero = catalogo.datos?.barberos.find((b) => b.id === barberId && ofreceTodos(b.servicios, serviceIds));
  const consulta = serviceIds.length && barbero && fecha ? { date: fecha, serviceIds, barberId: barbero.id } : null;
  const disponibilidad = useConsulta(consulta ? JSON.stringify([consulta, versionHorarios]) : null,
    (signal) => consultarDia(consulta!, signal));
  const cotizacion = disponibilidad.datos;
  const slot = barbero ? horarioOfrecido(cotizacion, startsAt, barbero.id) : undefined;
  const estimado = totalSeleccion(servicios, serviceIds);

  function limpiarDesde(paso: "barbero" | "fecha" | "horario") {
    if (paso === "barbero") setBarberId(null);
    if (paso !== "horario") setFecha(null);
    setStartsAt(null); setAviso(null); setError(null);
  }
  function alternar(id: string) {
    const r = cambiarSeleccion(servicios, elegidos, id);
    setElegidos(r.ids); setAvisoSeleccion(r.mensaje); setStartsAt(null); setAviso(null); setError(null);
  }
  function recargarHorarios() {
    if (consulta) invalidarDisponibilidad(consulta.serviceIds, consulta.barberId);
    setStartsAt(null); setVersionHorarios((v) => v + 1);
  }

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviandoRef.current) return;
    const r = armarTurno({ serviceIds, barberId: barbero?.id ?? null, startsAt, cotizacion, cliente });
    setErrores(r.errores ?? {}); setError(r.error ?? null);
    if (!r.datos) {
      const primero = (["nombre", "telefono", "notas"] as const).find((c) => r.errores?.[c]);
      if (primero) document.getElementById("turno-" + primero)?.focus();
      return;
    }
    const huella = JSON.stringify(r.datos);
    const clave = solicitud?.huella === huella ? solicitud.clave : generarClaveIdempotencia();
    setSolicitud({ huella, clave });
    enviandoRef.current = true; setEnviando(true); setAviso(null);
    try {
      const resultado = await api.panel.crearTurno(token, r.datos, clave);
      invalidarDisponibilidad(r.datos.serviceIds, r.datos.barberId ?? undefined);
      alCrear(resultado.appointment); // El formulario se cierra; se mantiene «enviando» para impedir otro envío.
      return;
    } catch (causa) {
      revisarError(causa);
      const fallo = aErrorApi(causa);
      const { mensaje, accion } = interpretarErrorTurno(fallo);
      if (accion === "recargar-horarios") { setAviso(mensaje); recargarHorarios(); }
      else if (accion === "recargar-catalogo") { setAviso(mensaje); setVersionCatalogo((v) => v + 1); recargarHorarios(); }
      else {
        if (accion === "nueva-clave") setSolicitud(null);
        setError(mensaje);
      }
      enviandoRef.current = false; setEnviando(false);
    }
  }

  return (
    <section className="mb-6 rounded-2xl border border-[#6488D0] bg-surface p-5 sm:p-7" aria-labelledby="titulo-nuevo-turno">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="eyebrow mb-2">Turno manual</p><h2 id="titulo-nuevo-turno" className="text-2xl font-semibold tracking-tight">Nuevo turno</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Para clientes que reservan en persona o por teléfono. Solo se ofrecen horarios disponibles.</p></div>
        <Button variant="secondary" className="public-secondary" disabled={enviando} onClick={cerrar}>Cerrar</Button>
      </div>
      {catalogo.cargando && <EstadoCarga mensaje="Cargando servicios y barberos…" />}
      {catalogo.error && <MensajeError className="mt-5" titulo="No pudimos cargar servicios y barberos" error={catalogo.error} onReintentar={() => setVersionCatalogo((v) => v + 1)} />}
      {catalogo.datos && <form noValidate onSubmit={(e) => void confirmar(e)} className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <fieldset disabled={enviando} className="grid min-w-0 gap-7">
          <Bloque numero={1} titulo="Servicios" descripcion={`Hasta ${MAX_SERVICIOS}. Combo completo no se combina con sus componentes.`}>
            <div className="grid gap-2 sm:grid-cols-2">
              {servicios.map((s) => {
                const marcado = elegidos.includes(s.id);
                return <label key={s.id} className={opcion}>
                  <input type="checkbox" className="size-5 shrink-0 accent-blue-600" checked={marcado}
                    disabled={!marcado && elegidos.length >= MAX_SERVICIOS} onChange={() => alternar(s.id)} />
                  <span className="min-w-0 flex-1 break-words">{s.name}</span>
                  <span className="shrink-0 text-xs text-muted">{formatearPrecio(s.price)} · {s.durationMin} min</span>
                </label>;
              })}
            </div>
            {avisoSeleccion && <p role="status" className="mt-3 text-sm text-amber-100">{avisoSeleccion}</p>}
          </Bloque>

          {serviceIds.length > 0 && <Bloque numero={2} titulo="Barbero">
            <div className="grid gap-2 sm:grid-cols-2">
              {catalogo.datos.barberos.map((b) => {
                const compatible = ofreceTodos(b.servicios, serviceIds);
                return <label key={b.id} className={opcion}>
                  <input type="radio" name="turno-barbero" className="size-5 shrink-0 accent-blue-600" checked={barbero?.id === b.id} disabled={!compatible}
                    onChange={() => { limpiarDesde("fecha"); setBarberId(b.id); }} />
                  <span className="min-w-0 flex-1"><span className="block">{b.displayName}</span>
                    {!compatible && <span className="block text-xs text-muted">No realiza todos los servicios elegidos.</span>}</span>
                </label>;
              })}
            </div>
            {barberId && !barbero && <p role="status" className="mt-3 text-sm text-amber-100">El barbero elegido no realiza todos los servicios. Elegí otro.</p>}
          </Bloque>}

          {barbero && <Bloque numero={3} titulo="Fecha" descripcion="Desde hoy hasta dentro de siete días · Hora de Argentina.">
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {fechas.map((dia) => <label key={dia} className={`${opcion} flex-col justify-center gap-1! px-2! text-center`}>
                <input type="radio" name="turno-fecha" className="sr-only" checked={fecha === dia} onChange={() => { limpiarDesde("horario"); setFecha(dia); }} />
                <span className="text-xs capitalize">{etiquetaFecha(dia)}</span>
              </label>)}
            </div>
          </Bloque>}

          {consulta && <Bloque numero={4} titulo="Horario" descripcion={fecha ? etiquetaFecha(fecha, true) : undefined}>
            {aviso && <p role="alert" className="mb-4 rounded-lg border border-amber-300/50 bg-amber-300/10 p-4 text-sm text-amber-100">{aviso}</p>}
            {disponibilidad.cargando && <EstadoCarga mensaje="Consultando horarios disponibles…" />}
            {disponibilidad.error && <MensajeError error={disponibilidad.error} titulo="No pudimos consultar los horarios" onReintentar={recargarHorarios} />}
            {cotizacion && (cotizacion.slots.length === 0
              ? <p className="text-sm text-muted">No hay horarios libres para {barbero!.displayName} este día. Elegí otra fecha.</p>
              : <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {cotizacion.slots.map((s) => <label key={s.startsAt} className={`${opcion} justify-center px-2!`}>
                  <input type="radio" name="turno-horario" className="sr-only" checked={slot?.startsAt === s.startsAt}
                    onChange={() => { setStartsAt(s.startsAt); setAviso(null); setError(null); }} />
                  <span className="font-semibold">{horaLocal(s.startsAt, cotizacion.timeZone)}</span>
                </label>)}
              </div>)}
            <Button variant="secondary" className="public-secondary mt-4" disabled={disponibilidad.cargando} onClick={recargarHorarios}>Actualizar horarios</Button>
          </Bloque>}

          {slot && <Bloque numero={5} titulo="Cliente">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id="turno-nombre" titulo="Nombre y apellido" error={errores.nombre}>
                <input id="turno-nombre" className="panel-control" maxLength={MAX_NOMBRE} value={cliente.nombre} aria-invalid={!!errores.nombre}
                  onChange={(e) => { setCliente((c) => ({ ...c, nombre: e.target.value })); setErrores((x) => ({ ...x, nombre: undefined })); }} />
              </Campo>
              <Campo id="turno-telefono" titulo="Teléfono" error={errores.telefono} ayuda="Con código de país. Ej.: +54 9 11 1234 5678">
                <input id="turno-telefono" type="tel" inputMode="tel" className="panel-control" maxLength={40} placeholder="+54 9 11 1234 5678" value={cliente.telefono}
                  aria-invalid={!!errores.telefono} onChange={(e) => { setCliente((c) => ({ ...c, telefono: e.target.value })); setErrores((x) => ({ ...x, telefono: undefined })); }} />
              </Campo>
              <div className="sm:col-span-2"><Campo id="turno-notas" titulo="Observaciones (opcional)" error={errores.notas}>
                <textarea id="turno-notas" className="panel-control min-h-24 resize-y" maxLength={MAX_NOTAS} value={cliente.notas} aria-invalid={!!errores.notas}
                  onChange={(e) => { setCliente((c) => ({ ...c, notas: e.target.value })); setErrores((x) => ({ ...x, notas: undefined })); }} />
              </Campo></div>
            </div>
          </Bloque>}
        </fieldset>

        <aside className="h-fit rounded-xl border border-line bg-[#14171D] p-5 text-sm lg:sticky lg:top-6" aria-labelledby="resumen-turno">
          <h3 id="resumen-turno" className="font-semibold">Resumen</h3>
          <dl className="mt-4 grid gap-3">
            <div><dt className="text-xs text-muted">Servicios</dt><dd className="mt-1">{cotizacion?.services.map((s) => s.name).join(" + ")
              || servicios.filter((s) => serviceIds.includes(s.id)).map((s) => s.name).join(" + ") || "Sin elegir"}</dd></div>
            <div><dt className="text-xs text-muted">Barbero</dt><dd className="mt-1">{barbero?.displayName ?? "Sin elegir"}</dd></div>
            <div><dt className="text-xs text-muted">Fecha y hora</dt><dd className="mt-1 first-letter:uppercase">{slot ? fechaHoraLocal(slot.startsAt, cotizacion!.timeZone) + " h" : "Sin elegir"}</dd></div>
          </dl>
          <div className="mt-4 border-t border-line pt-4">
            <p className="flex justify-between gap-3"><span className="text-muted">Duración</span><span>{formatearDuracion(cotizacion?.totalDurationMin ?? estimado.durationMin)}</span></p>
            <p className="mt-2 flex justify-between gap-3"><span className="text-muted">Total</span><strong className="text-lg">{formatearPrecio(cotizacion?.totalPrice ?? estimado.price)}</strong></p>
            <p className="mt-2 text-xs text-muted">{cotizacion ? "Precio y duración actualizados." : "Estimado; se confirma al consultar horarios."}</p>
          </div>
          {error && <MensajeError className="mt-4" error={{ message: error, detalles: [] }} titulo="No se pudo crear el turno" />}
          <Button type="submit" className="mt-5 w-full" disabled={enviando || !slot} aria-busy={enviando}>{enviando ? "Creando turno…" : "Crear turno"}</Button>
        </aside>
      </form>}
    </section>
  );
}

function Bloque({ numero, titulo, descripcion, children }: { numero: number; titulo: string; descripcion?: string; children: ReactNode }) {
  return <div className="min-w-0">
    <h3 className="mb-1 text-sm font-semibold"><span className="mr-2 text-[#91B5FF]">{String(numero).padStart(2, "0")}</span>{titulo}</h3>
    {descripcion && <p className="mb-3 text-xs leading-5 text-muted">{descripcion}</p>}
    <div className={descripcion ? "" : "mt-3"}>{children}</div>
  </div>;
}

function Campo({ id, titulo, error, ayuda, children }: { id: string; titulo: string; error?: string; ayuda?: string; children: ReactNode }) {
  return <label className="panel-filter" htmlFor={id}>{titulo}{children}
    {ayuda && <span className="text-xs">{ayuda}</span>}
    {error && <span className="text-sm text-red-200">{error}</span>}
  </label>;
}

