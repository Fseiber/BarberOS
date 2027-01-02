"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, EnlaceBoton } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { MensajeError, type ErrorMostrable } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { aErrorApi, api } from "@/lib/api";
import { formatearDuracion, formatearPrecio } from "@/lib/formato";
import { fechaHoraLocal, horaLocal, interpretarAcceso, leerAccesoCrudo } from "@/lib/reservas";
import { EtiquetaEstado } from "@/components/ui/EtiquetaEstado";
import type { TurnoPublico } from "@/types/api";
import { AVISO_ACCESO_PRIVADO } from "@/lib/mensajes-ux";

// sessionStorage no emite eventos dentro de la misma pestaña: alcanza con leerlo al renderizar.
const sinSuscripcion = () => () => {};

export function GestionReserva({ id, recienCreada }: { id: string; recienCreada: boolean }) {
  // undefined durante el render del servidor; null si este navegador no tiene el acceso.
  const crudo = useSyncExternalStore(sinSuscripcion, () => leerAccesoCrudo(id), () => undefined);
  const acceso = crudo === undefined ? undefined : interpretarAcceso(crudo);

  const consulta = useConsulta(acceso ? id : null, (signal) => api.reservas.consultar(id, acceso!.token, { signal }));
  const [actualizado, setActualizado] = useState<TurnoPublico | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [errorCancelar, setErrorCancelar] = useState<ErrorMostrable | null>(null);
  const [ahora] = useState(() => Date.now());
  const confirmacion = useRef<HTMLDivElement>(null);
  useEffect(() => { if (preguntando) confirmacion.current?.focus(); }, [preguntando]);

  if (acceso === undefined) return <EstadoCarga mensaje="Cargando tu reserva…" />;

  if (acceso === null) {
    return (
      <div>
        <p className="eyebrow mb-4">Tu reserva</p>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">No podemos mostrar esta reserva desde aquí.</h1>
        <p className="mt-5 max-w-xl text-base leading-8 text-muted">
          Por seguridad, el acceso para ver o cancelar un turno queda guardado solo en la pestaña del navegador
          donde se hizo la reserva, y vence 24 horas después del turno. Si cerraste esa pestaña o estás en otro
          dispositivo, comunicate con la barbería para consultar o cancelar tu turno.
        </p>
        <EnlaceBoton href="/reservar" className="public-primary mt-8">Hacer una nueva reserva</EnlaceBoton>
      </div>
    );
  }

  if (consulta.cargando) return <EstadoCarga mensaje="Cargando tu reserva…" />;
  if (consulta.error) {
    return (
      <MensajeError
        error={consulta.error.codigo === "TURNO_NO_ENCONTRADO"
          ? { message: "La reserva no existe o el acceso para gestionarla venció. Comunicate con la barbería.", detalles: [] }
          : consulta.error}
        titulo="No pudimos cargar tu reserva"
        onReintentar={consulta.error.codigo === "TURNO_NO_ENCONTRADO" ? undefined : consulta.recargar}
      />
    );
  }

  const turno = actualizado ?? consulta.datos;
  if (!turno) return null;
  const cancelable = turno.status === "RESERVED" && Date.parse(turno.startsAt) > ahora;

  async function cancelar() {
    if (cancelando || !acceso) return;
    setCancelando(true);
    setErrorCancelar(null);
    try {
      setActualizado(await api.reservas.cancelar(id, acceso.token));
      setPreguntando(false);
    } catch (error) {
      const fallo = aErrorApi(error);
      setErrorCancelar({ codigo: fallo.codigo, message: fallo.message, detalles: fallo.detalles });
    } finally {
      setCancelando(false);
    }
  }

  return (
    <div>
      <div className="mb-9 flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="eyebrow mb-4">{recienCreada && turno.status === "RESERVED" ? "Reserva confirmada" : "Tu reserva"}</p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {recienCreada && turno.status === "RESERVED" ? `¡Listo, ${turno.clientName}!` : `Turno de ${turno.clientName}`}
          </h1>
          <p className="mt-4 text-sm leading-7 text-muted">{recienCreada && turno.status === "RESERVED" ? "Tu turno quedó registrado. Te esperamos." : "Consultá los detalles y gestioná tu próxima visita."}</p>
        </div>
        <EtiquetaEstado estado={turno.status} />
      </div>
      {turno.status === "CANCELLED" && <p role="status" className="mb-6 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-5 text-sm leading-7 text-emerald-200">Tu turno está cancelado. Si querés volver, podés elegir un nuevo horario.</p>}
      {recienCreada && <div role="note" className="booking-notice mb-6"><p className="font-semibold">Conservá el acceso a tu turno</p><p className="mt-2">{AVISO_ACCESO_PRIVADO}</p></div>}
      <section aria-labelledby="detalle-titulo" className="booking-management-card">
        <div className="booking-ticket-heading">
          <div><p className="eyebrow mb-3">Fecha y hora · Argentina</p><p className="text-2xl font-semibold leading-tight tracking-tight first-letter:uppercase">{fechaHoraLocal(turno.startsAt)}</p><p className="mt-3 text-sm text-muted">Hasta las {horaLocal(turno.endsAt)} h · {formatearDuracion(turno.totalDurationMin)}</p></div>
          <div className="rounded-xl border border-line px-5 py-4"><p className="text-xs text-muted">Te atiende</p><p className="mt-2 text-xl font-semibold">{turno.barber.displayName}</p></div>
        </div>
        <div className="p-5 sm:p-8">
          <h2 id="detalle-titulo" className="mb-6 text-lg font-semibold">Detalle de tu visita</h2>
          <ul className="grid gap-4 border-b border-line pb-6">
            {turno.services.map((servicio) => (
              <li key={servicio.position} className="flex items-start justify-between gap-4 text-sm">
                <div><p className="font-medium">{servicio.name}</p><p className="mt-1 text-xs text-muted">{formatearDuracion(servicio.durationMin)}</p></div>
                <span className="shrink-0">{formatearPrecio(servicio.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center justify-between gap-4"><span className="text-sm text-muted">Total de la reserva</span><strong className="text-3xl font-semibold tracking-tight">{formatearPrecio(turno.totalPrice)}</strong></div>
          <dl className="mt-7 grid gap-5 border-t border-line pt-6 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Teléfono</dt><dd className="mt-2">{turno.clientPhone}</dd></div>
            <div><dt className="text-xs text-muted">Código de reserva</dt><dd className="mt-2 break-all font-mono text-xs text-muted">{turno.id}</dd></div>
          </dl>
          {cancelable && (
            <div className="mt-7 border-t border-line pt-6">
              {!preguntando ? (
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <p className="max-w-sm text-xs leading-6 text-muted">Si no podés venir, cancelá antes del inicio para liberar el horario.</p>
                  <Button id="abrir-cancelacion" variant="secondary" className="public-secondary shrink-0" onClick={() => setPreguntando(true)}>Cancelar turno</Button>
                </div>
              ) : (
                <div ref={confirmacion} tabIndex={-1} role="group" aria-labelledby="pregunta-cancelar" className="rounded-xl border border-red-400/40 bg-red-500/5 p-5">
                  <h3 id="pregunta-cancelar" className="text-base font-semibold">¿Querés cancelar este turno?</h3>
                  <p className="mt-2 text-sm leading-7 text-muted">El horario se liberará y esta acción no se puede deshacer.</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Button className="booking-danger" onClick={() => void cancelar()} disabled={cancelando} aria-busy={cancelando}>{cancelando ? "Cancelando…" : "Sí, cancelar turno"}</Button>
                    <Button variant="secondary" className="public-secondary" onClick={() => {
                      setPreguntando(false);
                      requestAnimationFrame(() => document.getElementById("abrir-cancelacion")?.focus());
                    }} disabled={cancelando}>No, mantenerlo</Button>
                  </div>
                </div>
              )}
              {errorCancelar && <MensajeError error={errorCancelar} titulo="No pudimos cancelar el turno" className="mt-5" />}
            </div>
          )}
        </div>
      </section>
      {!recienCreada && <p className="mt-6 max-w-2xl text-sm leading-7 text-muted">{AVISO_ACCESO_PRIVADO}</p>}
      <div className="mt-6 flex flex-wrap gap-3"><EnlaceBoton href="/" variant="secondary" className="public-secondary">Volver al inicio</EnlaceBoton>{turno.status === "CANCELLED" && <EnlaceBoton href="/reservar" className="public-primary">Reservar otro turno ↗</EnlaceBoton>}</div>
    </div>
  );
}
