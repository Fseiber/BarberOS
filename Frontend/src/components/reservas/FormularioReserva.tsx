"use client";

import { AvatarBarbero } from "@/components/barbers/AvatarBarbero";
import { ProgresoReserva } from "@/components/reservas/ProgresoReserva";
import { ResumenReserva } from "@/components/reservas/ResumenReserva";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Paso } from "@/components/reservas/Paso";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { MensajeError, type ErrorMostrable } from "@/components/ui/MensajeError";
import { useDisponibilidadSemana } from "@/hooks/useDisponibilidadSemana";
import { cambiarSeleccion, totalSeleccion } from "@/lib/seleccion-servicios";
import { aErrorApi, api, generarClaveIdempotencia } from "@/lib/api";
import type { BarberoConServicios } from "@/lib/datos-publicos";
import { formatearDuracion, formatearPrecio } from "@/lib/formato";
import {
  etiquetaFecha, fechaHoraLocal, guardarAcceso, horaLocal, MAX_NOMBRE, MAX_NOTAS, MAX_SERVICIOS,
  normalizarTelefono, partesFecha, validarNombre, validarNotas, validarTelefono,
} from "@/lib/reservas";
import type { DatosNuevaReserva, Servicio } from "@/types/api";

type Props = {
  servicios: Servicio[];
  barberos: BarberoConServicios[];
  /** Fechas admitidas por la API (hoy + 7 días), calculadas en el servidor. */
  fechas: string[];
  servicioInicial?: string;
  barberoInicial?: string;
};

type Campo = "nombre" | "telefono" | "notas";

const NOMBRES_CAMPOS: Record<string, string> = {
  clientName: "Nombre", clientPhone: "Teléfono", notes: "Observaciones",
  startsAt: "Horario", serviceIds: "Servicios", barberId: "Barbero", quoteVersion: "Cotización",
};

const claseCampo = "booking-field";
const claseOpcion = "booking-option";

export function FormularioReserva({ servicios, barberos, fechas, servicioInicial, barberoInicial }: Props) {
  const router = useRouter();
  const [paso, setPaso] = useState(1);

  const [elegidos, setElegidos] = useState<string[]>(() =>
    servicios.some((s) => s.id === servicioInicial) ? [servicioInicial!] : []);
  const [barberoElegido, setBarberoElegido] = useState<string | null>(() =>
    barberos.some((b) => b.id === barberoInicial) ? barberoInicial! : null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [horario, setHorario] = useState<{ clave: string; startsAt: string } | null>(null);
  const [cliente, setCliente] = useState({ nombre: "", telefono: "", notas: "" });
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({});
  const [intentoEnviar, setIntentoEnviar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<ErrorMostrable | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [avisoSeleccion, setAvisoSeleccion] = useState<string | null>(null);
  // Clave de idempotencia ligada a los datos exactos enviados: se reutiliza al reintentar lo mismo.
  const [solicitud, setSolicitud] = useState<{ huella: string; clave: string } | null>(null);
  const enviandoRef = useRef(false);

  // Servicios en el orden del catálogo (el backend calcula la cotización en ese orden).
  const serviceIds = servicios.filter((s) => elegidos.includes(s.id)).map((s) => s.id);
  const ofreceTodos = (barbero: BarberoConServicios) =>
    barbero.servicios === null || serviceIds.every((id) => barbero.servicios!.some((s) => s.id === id));
  const barberoSeleccionado = barberos.find((b) => b.id === barberoElegido);
  const barberoIncompatible = !!barberoSeleccionado && !ofreceTodos(barberoSeleccionado);
  const barberId = barberoSeleccionado && !barberoIncompatible ? barberoSeleccionado.id : null;

  const claveDisponibilidad = serviceIds.length && fecha ? `${fecha}|${serviceIds.join(",")}|${barberId ?? "cualquiera"}` : null;
  const disponibilidad = useDisponibilidadSemana(fechas, serviceIds, barberId, fecha);
  const totalEstimado = totalSeleccion(servicios, serviceIds);
  const cotizacion = disponibilidad.datos;
  const slot = horario?.clave === claveDisponibilidad
    ? cotizacion?.slots.find((s) => s.startsAt === horario.startsAt)
    : undefined;

  const errores: Record<Campo, string | null> = {
    nombre: validarNombre(cliente.nombre),
    telefono: validarTelefono(cliente.telefono),
    notas: validarNotas(cliente.notas),
  };
  const mostrarError = (campo: Campo) => (intentoEnviar || tocados[campo] ? errores[campo] : null);
  const datosValidos = !errores.nombre && !errores.telefono && !errores.notas;

  function alternarServicio(id: string) {
    setAviso(null);
    const seleccion = cambiarSeleccion(servicios, elegidos, id);
    setElegidos(seleccion.ids);
    setAvisoSeleccion(seleccion.mensaje);
    setHorario(null);
  }

  function actualizarDisponibilidad() {
    setPaso((actual) => Math.min(actual, 4));
    setHorario(null);
    disponibilidad.recargar();
  }

  function cambiarCliente(campo: Campo, valor: string) {
    setCliente((actual) => ({ ...actual, [campo]: valor }));
  }

  async function confirmar() {
    setIntentoEnviar(true);
    if (!datosValidos) {
      // Lleva al usuario al primer campo con error (en celular suele quedar fuera de pantalla).
      const primero = (["nombre", "telefono", "notas"] as const).find((campo) => errores[campo]);
      document.getElementById(`campo-${primero}`)?.focus();
      return;
    }
    if (!slot || !cotizacion || enviandoRef.current) return;
    enviandoRef.current = true;
    setEnviando(true);
    setErrorEnvio(null);
    setAviso(null);

    const datos: DatosNuevaReserva = {
      serviceIds,
      barberId,
      startsAt: slot.startsAt,
      quoteVersion: cotizacion.quoteVersion,
      clientName: cliente.nombre.trim(),
      clientPhone: normalizarTelefono(cliente.telefono),
      notes: cliente.notas.trim() || null,
    };
    const huella = JSON.stringify(datos);
    const clave = solicitud?.huella === huella ? solicitud.clave : generarClaveIdempotencia();
    setSolicitud({ huella, clave });

    try {
      const resultado = await api.reservas.crear(datos, clave);
      guardarAcceso(resultado.appointment.id, { token: resultado.managementToken, vence: resultado.managementExpiresAt });
      // Se mantiene "enviando" hasta que cambia la página para impedir otro envío.
      router.push(`/reserva/${resultado.appointment.id}?nueva=1`);
      return;
    } catch (error) {
      const fallo = aErrorApi(error);
      switch (fallo.codigo) {
        case "HORARIO_OCUPADO":
          setAviso("Ese horario acaba de ocuparse. Elegí otro de la lista actualizada.");
          actualizarDisponibilidad();
          break;
        case "CATALOGO_CAMBIADO":
          setAviso("Los precios o la duración de los servicios cambiaron. Revisá el total actualizado y confirmá de nuevo.");
          actualizarDisponibilidad();
          router.refresh();
          break;
        case "IDEMPOTENCIA_INCOMPATIBLE":
          setSolicitud(null);
          setErrorEnvio({ message: "La solicitud anterior no coincide con estos datos. Volvé a confirmar.", detalles: [] });
          break;
        case "SIN_CONEXION":
        case "SERVIDOR_NO_DISPONIBLE":
          setErrorEnvio({
            message: "No pudimos confirmar si la reserva se registró. Volvé a tocar «Confirmar reserva»: reenviaremos la misma solicitud, así que no se va a duplicar.",
            detalles: [],
          });
          break;
        default:
          setErrorEnvio({
            message: fallo.message,
            detalles: fallo.detalles.map((d) => ({ campo: NOMBRES_CAMPOS[d.campo] ?? d.campo, mensaje: d.mensaje })),
          });
      }
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  const nombreBarberoResumen = barberoSeleccionado && !barberoIncompatible
    ? barberoSeleccionado.displayName
    : slot ? `${slot.barberName} (asignado automáticamente)` : "Cualquier barbero disponible";

  const pasoDisponible = serviceIds.length === 0 ? 1 : !fecha ? 3 : !slot ? 4 : 5;
  const pasoActual = Math.min(paso, pasoDisponible);
  const puedeAvanzar = pasoActual === 1 ? serviceIds.length > 0
    : pasoActual === 2 ? true : pasoActual === 3 ? !!fecha : !!slot;

  function irPaso(numero: number) {
    if (enviando || numero < 1 || numero > pasoDisponible) return;
    setPaso(numero);
    document.getElementById("reserva-progreso")?.focus();
  }

  function avanzar() {
    if (puedeAvanzar && pasoActual < 5) irPaso(pasoActual + 1);
  }

  return (
    <form noValidate className="booking-layout" data-booking-step={pasoActual}
      onSubmit={(evento) => { evento.preventDefault(); if (pasoActual === 5) void confirmar(); else avanzar(); }}>
      <div className="min-w-0">
        <ProgresoReserva actual={pasoActual} disponible={pasoDisponible} cambiar={irPaso} />
        <div className="booking-content">
          <Paso numero={1} activo={pasoActual === 1} titulo="¿Qué hacemos hoy?" descripcion={`Elegí hasta ${MAX_SERVICIOS} servicios o resolvé todo con el combo.`}>
            <div className="booking-services grid gap-3">
              {servicios.map((servicio) => {
                const marcado = elegidos.includes(servicio.id);
                const combo = servicio.name.trim().toLowerCase() === "combo completo";
                return (
                  <label key={servicio.id} className={`${claseOpcion} booking-service ${combo ? "booking-combo" : ""}`}>
                    <input type="checkbox" className="sr-only" checked={marcado} disabled={enviando || (!marcado && elegidos.length >= MAX_SERVICIOS)} onChange={() => alternarServicio(servicio.id)} />
                    <span className="flex w-full items-center gap-3">
                      <span aria-hidden="true" className="booking-check shrink-0">{marcado ? "✓" : ""}</span>
                      <span className="min-w-0 flex-1"><span className="block font-semibold">{servicio.name}</span><span className="mt-1 block text-sm text-muted">{formatearDuracion(servicio.durationMin)}</span></span>
                      <span className="shrink-0 font-semibold">{formatearPrecio(servicio.price)}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {avisoSeleccion && <p role="status" className="booking-notice mt-4">{avisoSeleccion}</p>}
          </Paso>

          {serviceIds.length > 0 && (
            <Paso numero={2} activo={pasoActual === 2} titulo="Elegí con quién." descripcion="Podés elegir un profesional o ver cualquier barbero disponible.">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={claseOpcion}>
                  <input type="radio" name="barbero" className="sr-only" checked={barberId === null} disabled={enviando} onChange={() => { setBarberoElegido(null); setHorario(null); setAviso(null); }} />
                  <span className="flex w-full items-center gap-3">
                    <span aria-hidden="true" className="booking-avatar flex items-center justify-center text-2xl">↗</span>
                    <span className="min-w-0 flex-1"><span className="block font-medium">Cualquier barbero disponible</span><span className="mt-1 block text-xs leading-5 text-muted">Más opciones de horarios para vos.</span></span>
                    <span aria-hidden="true" className="booking-check shrink-0">{barberId === null ? "✓" : ""}</span>
                  </span>
                </label>
                {barberos.map((barbero) => {
                  const compatible = ofreceTodos(barbero);
                  return (
                    <label key={barbero.id} className={claseOpcion}>
                      <input type="radio" name="barbero" className="sr-only" checked={barberId === barbero.id} disabled={enviando || !compatible}
                        onChange={() => { setBarberoElegido(barbero.id); setHorario(null); setAviso(null); }} />
                      <span className="flex w-full items-center gap-3">
                        <AvatarBarbero barbero={barbero} className="booking-avatar" />
                        <span className="min-w-0 flex-1"><span className="block font-medium">{barbero.displayName}</span>
                          {!compatible && <span className="mt-1 block text-xs leading-5 text-muted">No realiza todos los servicios elegidos.</span>}
                        </span>
                        <span aria-hidden="true" className="booking-check shrink-0">{barberId === barbero.id ? "✓" : ""}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {barberoIncompatible && <p role="status" className="booking-notice mt-4">{barberoSeleccionado.displayName} no realiza todos los servicios elegidos; te mostramos cualquier barbero disponible.</p>}
            </Paso>
          )}

          {serviceIds.length > 0 && (
            <Paso numero={3} activo={pasoActual === 3} titulo="Encontrá tu día." descripcion="Desde hoy hasta dentro de siete días. Todos los horarios son de Argentina.">
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-4 xl:grid-cols-8">
                {fechas.map((dia, indice) => {
                  const partes = partesFecha(dia);
                  const semana = indice === 0 ? "Hoy" : indice === 1 ? "Mañana" : partes.semana;
                  const resultadoDia = disponibilidad.dias[dia];
                  const conHorarios = !!resultadoDia?.datos?.slots.length;
                  const estadoDia = resultadoDia?.error ? "Error" : resultadoDia?.datos ? conHorarios ? "Disponible" : "Sin horarios" : "Pendiente";
                  return (
                    <label key={dia} className={`${claseOpcion} booking-date ${conHorarios ? "booking-date-open" : ""}`}>
                      <input type="radio" name="fecha" className="sr-only" checked={fecha === dia} disabled={enviando}
                        onChange={() => { setFecha(dia); setHorario(null); setAviso(null); }} aria-label={etiquetaFecha(dia, true)} />
                      <span className="text-[11px] text-muted capitalize">{semana}</span>
                      <span className="text-sm font-semibold">{partes.dia}</span>
                      <span className={`text-[10px] leading-4 ${conHorarios ? "text-emerald-300" : resultadoDia?.error ? "text-red-300" : "text-muted"}`}>{estadoDia}</span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button variant="secondary" className="public-secondary" disabled={disponibilidad.consultando || !disponibilidad.proximaFecha || enviando} onClick={() => {
                  if (disponibilidad.proximaFecha) { setFecha(disponibilidad.proximaFecha); setHorario(null); setAviso(null); }
                }}>Próximo día disponible ↗</Button>
                <Button variant="secondary" className="public-secondary" disabled={disponibilidad.consultando || enviando} onClick={actualizarDisponibilidad}>Actualizar días</Button>
              </div>
              <p role="status" className="mt-4 text-xs leading-6 text-muted">
                {disponibilidad.consultando ? "Buscando horarios para los próximos siete días…" : disponibilidad.errorSemana
                  ? "Hay días sin verificar. No se consideran días sin horarios." : !disponibilidad.proximaFecha
                  ? "No hay otro día con horarios después de la fecha elegida en esta ventana." : "La disponibilidad se actualiza al cambiar los servicios o el profesional."}
              </p>
              {disponibilidad.errorSemana && <MensajeError error={disponibilidad.errorSemana} titulo="No pudimos completar la disponibilidad" onReintentar={actualizarDisponibilidad} className="mt-4" />}
            </Paso>
          )}

          {claveDisponibilidad && (
            <Paso numero={4} activo={pasoActual === 4} titulo="Un horario para vos." descripcion={fecha ? `${etiquetaFecha(fecha, true)} · Hora de Argentina` : undefined}>
              {aviso && <p role="alert" className="booking-notice mb-5">{aviso}</p>}
              {disponibilidad.cargando && <EstadoCarga mensaje="Buscando horarios disponibles…" />}
              {disponibilidad.error && <MensajeError error={disponibilidad.error} titulo="No pudimos consultar los horarios" onReintentar={actualizarDisponibilidad} />}
              {cotizacion && (cotizacion.slots.length === 0
                ? <EstadoVacio titulo="No hay horarios libres este día" descripcion="Volvé al paso anterior y elegí otra fecha o el próximo día disponible." />
                : <div className="grid gap-7">
                  {[{ titulo: "Mañana", tarde: false }, { titulo: "Tarde", tarde: true }].map((grupo) => {
                    const opciones = cotizacion.slots.filter((opcion) => (Number(horaLocal(opcion.startsAt, cotizacion.timeZone).split(":")[0]) >= 13) === grupo.tarde);
                    return opciones.length > 0 && (
                      <div key={grupo.titulo}>
                        <h3 className="mb-3 text-sm font-medium">{grupo.titulo} <span className="ml-2 text-xs text-muted">{opciones.length} opciones</span></h3>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {opciones.map((opcion) => (
                            <label key={opcion.startsAt} className={`${claseOpcion} booking-time`}>
                              <input type="radio" name="horario" className="sr-only" checked={slot?.startsAt === opcion.startsAt} disabled={enviando}
                                onChange={() => { setHorario({ clave: claveDisponibilidad, startsAt: opcion.startsAt }); setAviso(null); }} />
                              <span className="font-semibold">{horaLocal(opcion.startsAt, cotizacion.timeZone)}</span>
                              {barberId === null && <span className="mt-1 truncate text-[10px] text-muted">{opcion.barberName}</span>}
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Paso>
          )}

          {slot && cotizacion && (
            <Paso numero={5} activo={pasoActual === 5} titulo="Ya casi estamos." descripcion="Completá tus datos y revisá el resumen antes de confirmar.">
              <div className="grid gap-5">
                <label className="block text-sm font-medium">Nombre y apellido
                  <input id="campo-nombre" className={claseCampo} autoComplete="name" maxLength={MAX_NOMBRE} value={cliente.nombre} disabled={enviando}
                    onChange={(e) => cambiarCliente("nombre", e.target.value)} onBlur={() => setTocados((t) => ({ ...t, nombre: true }))}
                    aria-invalid={!!mostrarError("nombre")} aria-describedby="error-nombre" />
                  <span id="error-nombre" className="mt-2 block text-xs text-red-300">{mostrarError("nombre")}</span>
                </label>
                <label className="block text-sm font-medium">Teléfono
                  <input id="campo-telefono" aria-label="Teléfono" className={claseCampo} type="tel" inputMode="tel" autoComplete="tel" placeholder="+54 9 11 1234 5678" maxLength={40} value={cliente.telefono} disabled={enviando}
                    onChange={(e) => cambiarCliente("telefono", e.target.value)} onBlur={() => setTocados((t) => ({ ...t, telefono: true }))}
                    aria-invalid={!!mostrarError("telefono")} aria-describedby="ayuda-telefono error-telefono" />
                  <span id="ayuda-telefono" className="mt-2 block text-xs leading-6 text-muted">Usá el código de país. Ejemplo: +54 9 11 1234 5678.</span>
                  <span id="error-telefono" className="mt-1 block text-xs text-red-300">{mostrarError("telefono")}</span>
                </label>
                <label className="block text-sm font-medium">Observaciones <span className="font-normal text-muted">(opcional)</span>
                  <textarea id="campo-notas" className={`${claseCampo} min-h-28`} maxLength={MAX_NOTAS} value={cliente.notas} disabled={enviando}
                    onChange={(e) => cambiarCliente("notas", e.target.value)} onBlur={() => setTocados((t) => ({ ...t, notas: true }))}
                    aria-invalid={!!mostrarError("notas")} aria-describedby="error-notas" />
                  <span id="error-notas" className="mt-2 block text-xs text-red-300">{mostrarError("notas")}</span>
                </label>
              </div>
              <section aria-labelledby="resumen-titulo" className="mt-7 rounded-xl border border-line bg-background p-5">
                <h3 id="resumen-titulo" className="mb-4 text-sm font-semibold">Revisá tu reserva</h3>
                <p className="text-sm leading-7">{cotizacion.services.map((s) => s.name).join(" + ")}</p>
                <p className="mt-2 text-sm leading-7 text-muted">{nombreBarberoResumen} · {fechaHoraLocal(slot.startsAt, cotizacion.timeZone)} h</p>
                <p className="mt-3 text-sm">{formatearDuracion(cotizacion.totalDurationMin)} · <strong>{formatearPrecio(cotizacion.totalPrice)}</strong></p>
              </section>
              {errorEnvio && <MensajeError error={errorEnvio} titulo="No pudimos confirmar la reserva" className="mt-5" />}
            </Paso>
          )}

          <div className="booking-footer">
            <details className="booking-mobile-disclosure">
              <summary className="booking-mobile-toggle">Ver resumen <span className="font-semibold">{formatearPrecio(cotizacion?.totalPrice ?? totalEstimado.price)} · {formatearDuracion(cotizacion?.totalDurationMin ?? totalEstimado.durationMin)}</span></summary>
              <ResumenReserva movil servicios={servicios.filter((s) => serviceIds.includes(s.id)).map((s) => s.name)}
                barbero={nombreBarberoResumen} fecha={fecha} inicio={slot?.startsAt}
                precio={cotizacion?.totalPrice ?? totalEstimado.price} duracion={cotizacion?.totalDurationMin ?? totalEstimado.durationMin} zona={cotizacion?.timeZone} />
            </details>
            <div className="booking-navigation">
            <Button variant="secondary" className="public-secondary" disabled={pasoActual === 1 || enviando} onClick={() => irPaso(pasoActual - 1)}>← Anterior</Button>
            {pasoActual < 5
              ? <Button key="siguiente" className="public-primary" disabled={!puedeAvanzar || enviando} onClick={(evento) => { evento.preventDefault(); avanzar(); }}>Siguiente →</Button>
              : <Button key="confirmar" type="submit" className="public-primary" disabled={enviando || !slot || !cotizacion} aria-busy={enviando}>{enviando ? "Confirmando…" : "Confirmar reserva"}</Button>}
            </div>
          </div>
          <p className="px-5 pb-5 text-center text-xs leading-6 text-muted">La reserva se confirma únicamente cuando veas la pantalla de confirmación.</p>
        </div>
      </div>
      <ResumenReserva servicios={servicios.filter((s) => serviceIds.includes(s.id)).map((s) => s.name)}
        barbero={nombreBarberoResumen} fecha={fecha} inicio={slot?.startsAt}
        precio={cotizacion?.totalPrice ?? totalEstimado.price} duracion={cotizacion?.totalDurationMin ?? totalEstimado.durationMin} zona={cotizacion?.timeZone} />
    </form>
  );
}
