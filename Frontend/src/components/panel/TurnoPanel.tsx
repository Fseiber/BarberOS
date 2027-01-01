"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { EtiquetaEstado } from "@/components/ui/EtiquetaEstado";
import { MensajeError, type ErrorMostrable } from "@/components/ui/MensajeError";
import { aErrorApi, api } from "@/lib/api";
import { formatearDuracion, formatearPrecio } from "@/lib/formato";
import { horaLocal } from "@/lib/reservas";
import type { TurnoInterno } from "@/types/api";

type Accion = "COMPLETED" | "NO_SHOW" | "CANCELLED";

const TEXTOS: Record<Accion, { boton: string; pregunta: string; confirmar: string }> = {
  COMPLETED: { boton: "Marcar completado", pregunta: "¿Marcar este turno como completado?", confirmar: "Sí, completado" },
  NO_SHOW: { boton: "Marcar ausente", pregunta: "¿Marcar que el cliente no asistió?", confirmar: "Sí, no asistió" },
  CANCELLED: { boton: "Cancelar turno", pregunta: "¿Cancelar este turno? No se puede deshacer.", confirmar: "Sí, cancelar" },
};

type Props = {
  turno: TurnoInterno;
  token: string;
  esAdmin: boolean;
  /** Momento en que se cargó la agenda (ms), para aplicar las reglas de tiempo del backend. */
  ahora: number;
  alActualizar: () => void;
  revisarError: (error: unknown) => void;
};

export function TurnoPanel({ turno, token, esAdmin, ahora, alActualizar, revisarError }: Props) {
  const [pregunta, setPregunta] = useState<Accion | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<ErrorMostrable | null>(null);

  // Mismas reglas que appointments.service.ts (el servidor vuelve a validarlas):
  // completar / ausente solo cuando terminó; cancelar solo ADMIN y antes del inicio.
  const reservado = turno.status === "RESERVED";
  const acciones: Accion[] = [];
  if (reservado && Date.parse(turno.endsAt) <= ahora) acciones.push("COMPLETED", "NO_SHOW");
  if (reservado && esAdmin && Date.parse(turno.startsAt) > ahora) acciones.push("CANCELLED");

  async function ejecutar(accion: Accion) {
    setProcesando(true);
    setError(null);
    try {
      if (accion === "CANCELLED") await api.panel.cancelarTurno(token, turno.id);
      else await api.panel.cambiarEstado(token, turno.id, accion);
      setPregunta(null);
      alActualizar();
    } catch (causa) {
      revisarError(causa);
      const fallo = aErrorApi(causa);
      setError({ codigo: fallo.codigo, message: fallo.message, detalles: fallo.detalles });
    } finally {
      setProcesando(false);
    }
  }

  return (
    <article className="panel-turno-detail">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl">
            {horaLocal(turno.startsAt)}
            <span className="text-base text-muted"> a {horaLocal(turno.endsAt)}</span>
          </p>
          <p className="mt-1 text-xs text-muted">{turno.barber.displayName}</p>
        </div>
        <EtiquetaEstado estado={turno.status} />
      </div>

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">Cliente</dt>
          <dd className="mt-1">{turno.clientName}</dd>
          <dd className="mt-1">
            <a className="text-accent underline underline-offset-4" href={`tel:${turno.clientPhone}`}>{turno.clientPhone}</a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Servicios</dt>
          <dd className="mt-1">{turno.services.map((s) => s.name).join(" + ")}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Duración y total</dt>
          <dd className="mt-1">
            {formatearDuracion(turno.totalDurationMin)} · <span className="text-accent">{formatearPrecio(turno.totalPrice)}</span>
          </dd>
        </div>
        {turno.notes && (
          <div className="sm:col-span-3">
            <dt className="text-xs text-muted">Observaciones</dt>
            <dd className="mt-1 whitespace-pre-line">{turno.notes}</dd>
          </div>
        )}
      </dl>

      {acciones.length > 0 && (
        <div className="mt-5 border-t border-line pt-5">
          {pregunta ? (
            <div role="group" aria-label={TEXTOS[pregunta].pregunta}>
              <p className="text-sm">{TEXTOS[pregunta].pregunta}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button key="confirmar-accion" onClick={() => void ejecutar(pregunta)} disabled={procesando} aria-busy={procesando}>
                  {procesando ? "Guardando…" : TEXTOS[pregunta].confirmar}
                </Button>
                <Button variant="secondary" onClick={() => setPregunta(null)} disabled={procesando}>Volver</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {acciones.map((accion) => (
                <Button key={accion} variant="secondary" onClick={() => { setError(null); setPregunta(accion); }}>
                  {TEXTOS[accion].boton}
                </Button>
              ))}
            </div>
          )}
          {error && <MensajeError error={error} titulo="No se pudo actualizar el turno" className="mt-4" />}
        </div>
      )}
      {reservado && acciones.length === 0 && (
        <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
          {esAdmin ? "El turno está en curso: podrás marcarlo cuando termine." : "Podrás marcarlo como completado o ausente cuando termine."}
        </p>
      )}
    </article>
  );
}
