"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, aErrorApi, ErrorApi } from "@/lib/api";

type SesionActual = Awaited<ReturnType<typeof api.autenticacion.sesionActual>>;
type Estado = { datos?: SesionActual; error?: ErrorApi };
const PLAZO_VERIFICACION_MS = 15_000;

/** Solo la sesión conserva su identidad durante una revalidación pendiente. */
export function useSesionVerificada() {
  const [estado, setEstado] = useState<Estado>({});
  const [revision, setRevision] = useState(0);
  const [activa, setActiva] = useState(true);
  const peticion = useRef<AbortController | null>(null);
  const recargar = useCallback(() => {
    if (peticion.current) return;
    setActiva(true);
    setRevision((actual) => actual + 1);
  }, []);
  const invalidar = useCallback(() => {
    peticion.current?.abort();
    peticion.current = null;
    setActiva(false);
    setEstado({});
  }, []);

  useEffect(() => {
    if (!activa) return;
    const controlador = new AbortController();
    peticion.current = controlador;
    const temporizador = window.setTimeout(() => {
      controlador.abort();
      if (peticion.current === controlador) peticion.current = null;
      setEstado({ error: new ErrorApi(0, "SESION_SIN_VERIFICAR", "No pudimos verificar la sesión a tiempo. Reintentá para continuar.") });
    }, PLAZO_VERIFICACION_MS);
    api.autenticacion.sesionActual({ signal: controlador.signal }).then(
      (datos) => {
        if (controlador.signal.aborted) return;
        if (!Number.isFinite(datos.expiresAt) || datos.expiresAt <= Date.now()) {
          setEstado({ error: new ErrorApi(401, "SESION_EXPIRADA", "La sesión expiró.") });
        } else setEstado({ datos });
      },
      (error: unknown) => {
        // Un fallo de red retira el panel; no prolonga la identidad anterior.
        if (!controlador.signal.aborted) setEstado({ error: aErrorApi(error) });
      },
    ).finally(() => {
      window.clearTimeout(temporizador);
      if (peticion.current === controlador) peticion.current = null;
    });
    return () => {
      controlador.abort();
      window.clearTimeout(temporizador);
      if (peticion.current === controlador) peticion.current = null;
    };
  }, [activa, revision]);

  const datos = activa ? estado.datos : undefined;
  useEffect(() => {
    if (!datos) return;
    // Sigue vigente aunque /auth/me esté pendiente o la red deje de responder.
    const temporizador = window.setTimeout(() => {
      peticion.current?.abort();
      peticion.current = null;
      setEstado({ error: new ErrorApi(401, "SESION_EXPIRADA", "La sesión expiró.") });
    }, Math.max(0, datos.expiresAt - Date.now()));
    return () => window.clearTimeout(temporizador);
  }, [datos]);

  useEffect(() => {
    if (!activa) return;
    window.addEventListener("focus", recargar);
    return () => window.removeEventListener("focus", recargar);
  }, [activa, recargar]);

  return { datos, error: estado.error, recargar, invalidar };
}
