"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { aErrorApi, type ErrorApi } from "@/lib/api";

type Resultado<T> = { clave: string; version: number; datos?: T; error?: ErrorApi };

export type EstadoConsulta<T> = {
  datos: T | undefined;
  error: ErrorApi | undefined;
  cargando: boolean;
  recargar: () => void;
};

/**
 * Ejecuta una consulta a la API desde un componente de cliente.
 * - `clave` identifica la consulta: cuando cambia, se vuelve a pedir; con null no se consulta.
 * - Cancela la petición anterior si el componente se desmonta o cambia la clave.
 */
export function useConsulta<T>(
  clave: string | null,
  consultar: (signal: AbortSignal) => Promise<T>,
): EstadoConsulta<T> {
  const [version, setVersion] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);
  const ejecutar = useEffectEvent((signal: AbortSignal) => consultar(signal));

  useEffect(() => {
    if (clave === null) return;
    const controlador = new AbortController();
    ejecutar(controlador.signal).then(
      (datos) => {
        if (!controlador.signal.aborted) setResultado({ clave, version, datos });
      },
      (error: unknown) => {
        if (!controlador.signal.aborted) setResultado({ clave, version, error: aErrorApi(error) });
      },
    );
    return () => controlador.abort();
  }, [clave, version]);

  const recargar = useCallback(() => setVersion((actual) => actual + 1), []);
  const vigente = resultado && resultado.clave === clave && resultado.version === version ? resultado : null;

  return {
    datos: vigente?.datos,
    error: vigente?.error,
    cargando: clave !== null && vigente === null,
    recargar,
  };
}
