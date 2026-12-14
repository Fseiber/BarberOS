"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { aErrorApi, type ErrorApi } from "@/lib/api";
import { consultarDia, invalidarDisponibilidad } from "@/lib/disponibilidad-reservas";
import type { Disponibilidad } from "@/types/api";

type Dia = { datos?: Disponibilidad; error?: ErrorApi };
type Resultado = { clave: string; version: number; dias: Record<string, Dia>; completo: boolean };

export function useDisponibilidadSemana(fechas: string[], serviceIds: string[], barberId: string | null, fecha: string | null) {
  const clave = serviceIds.length ? JSON.stringify([fechas, serviceIds, barberId]) : null;
  const [version, setVersion] = useState(0);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const consultar = useEffectEvent((dia: string, signal: AbortSignal) =>
    consultarDia({ date: dia, serviceIds, barberId: barberId ?? undefined }, signal));

  useEffect(() => {
    if (!clave) return;
    const controlador = new AbortController();
    const [dias] = JSON.parse(clave) as [string[], string[], string | null];
    const guardados: Record<string, Dia> = {};
    async function explorar() {
      for (const dia of dias) {
        try {
          const datos = await consultar(dia, controlador.signal);
          if (controlador.signal.aborted) return;
          guardados[dia] = { datos };
        } catch (error) {
          if (controlador.signal.aborted) return;
          guardados[dia] = { error: aErrorApi(error) };
          setResultado({ clave: clave!, version, dias: { ...guardados }, completo: true });
          return; // No insistir tras un fallo ni clasificar los días restantes como vacíos.
        }
        setResultado({ clave: clave!, version, dias: { ...guardados }, completo: false });
      }
      setResultado({ clave: clave!, version, dias: { ...guardados }, completo: true });
    }
    void explorar();
    return () => controlador.abort();
  }, [clave, version]);

  const recargar = useCallback(() => {
    if (!clave) return;
    const [, servicios, barbero] = JSON.parse(clave) as [string[], string[], string | null];
    invalidarDisponibilidad(servicios, barbero ?? undefined);
    setVersion((actual) => actual + 1);
  }, [clave]);

  const vigente = resultado?.clave === clave && resultado.version === version ? resultado : null;
  const dias = vigente?.dias ?? {};
  const elegido = fecha ? dias[fecha] : undefined;
  const errorSemana = Object.values(dias).find((dia) => dia.error)?.error;
  const consultando = !!clave && !vigente?.completo;
  const siguientes = fechas.filter((dia) => !fecha || dia > fecha);
  const proximaFecha = !consultando && !errorSemana
    ? siguientes.find((dia) => (dias[dia]?.datos?.slots.length ?? 0) > 0)
    : undefined;

  return {
    datos: elegido?.datos,
    error: elegido?.error,
    cargando: !!fecha && !elegido && consultando,
    recargar,
    dias,
    errorSemana,
    consultando,
    proximaFecha,
  };
}
