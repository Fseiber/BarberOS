"use client";

import { MarcoPanel } from "./MarcoPanel";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { api, ErrorApi } from "@/lib/api";
import { borrarSesion, interpretarSesion, leerSesionCruda, suscribirSesion } from "@/lib/sesion";
import type { Usuario } from "@/types/api";

type ContextoSesion = {
  token: string;
  usuario: Usuario;
  cerrarSesion: () => void;
  /** Revisa un error de la API: si es 401 cierra la sesión y lleva al login. */
  revisarError: (error: unknown) => void;
};

const Contexto = createContext<ContextoSesion | null>(null);

export function useSesion(): ContextoSesion {
  const sesion = useContext(Contexto);
  if (!sesion) throw new Error("useSesion debe usarse dentro de ProveedorSesion.");
  return sesion;
}


/** Protege las páginas del panel: valida el JWT con GET /api/auth/me antes de mostrarlas. */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const router = useRouter();
  // undefined en el servidor; null si no hay sesión válida en esta pestaña.
  const crudo = useSyncExternalStore(suscribirSesion, leerSesionCruda, () => undefined);
  const sesion = crudo === undefined ? undefined : interpretarSesion(crudo);
  const token = sesion?.token;

  // Evita una segunda redirección (sin motivo) cuando borrar la sesión vuelve a renderizar.
  const redirigido = useRef(false);
  const salir = useCallback((motivo?: "expirada") => {
    if (redirigido.current) return;
    redirigido.current = true;
    router.replace(motivo ? `/panel/login?motivo=${motivo}` : "/panel/login");
    borrarSesion();
  }, [router]);

  const identidad = useConsulta(token ? `yo|${token.slice(-12)}` : null, async (signal) => {
    try {
      return await api.autenticacion.usuarioActual(token!, { signal });
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 401) salir("expirada");
      throw error;
    }
  });

  // Sin sesión: al login. Con sesión: cerrar automáticamente al vencer los 15 minutos.
  useEffect(() => {
    if (crudo === undefined) return;
    const actual = interpretarSesion(crudo);
    if (!actual) {
      salir(crudo ? "expirada" : undefined);
      return;
    }
    const temporizador = window.setTimeout(() => salir("expirada"), Math.max(0, actual.vence - Date.now()));
    return () => window.clearTimeout(temporizador);
  }, [crudo, salir]);

  const revisarError = useCallback((error: unknown) => {
    if (error instanceof ErrorApi && error.estado === 401) salir("expirada");
  }, [salir]);

  if (!sesion) return <EstadoCarga mensaje="Verificando la sesión…" />;
  if (identidad.error) {
    return (
      <div>
        <MensajeError
          error={identidad.error}
          titulo="No pudimos verificar tu sesión"
          onReintentar={identidad.error.estado === 401 ? undefined : identidad.recargar}
        />
        <Button type="button" variant="secondary" className="mt-4" onClick={() => salir()}>
          Cerrar sesión
        </Button>
      </div>
    );
  }
  if (!identidad.datos) return <EstadoCarga mensaje="Verificando la sesión…" />;

  const usuario = identidad.datos;
  return (
    <Contexto.Provider value={{ token: sesion.token, usuario, cerrarSesion: () => salir(), revisarError }}>
      <MarcoPanel usuario={usuario} cerrarSesion={() => salir()}>
        {children}
      </MarcoPanel>
    </Contexto.Provider>
  );
}
