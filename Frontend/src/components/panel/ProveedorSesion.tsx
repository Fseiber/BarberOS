"use client";

import { MarcoPanel } from "./MarcoPanel";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { api, aErrorApi, ErrorApi } from "@/lib/api";
import { destinoLogin, limpiarSesionAnterior } from "@/lib/sesion";
import type { Usuario } from "@/types/api";

type ContextoSesion = {
  /** Argumento legado de las llamadas del panel; no contiene un JWT ni autoriza solicitudes. */
  token: string;
  usuario: Usuario;
  cerrarSesion: () => void;
  revisarError: (error: unknown) => void;
};
const Contexto = createContext<ContextoSesion | null>(null);
export function useSesion(): ContextoSesion {
  const sesion = useContext(Contexto);
  if (!sesion) throw new Error("useSesion debe usarse dentro de ProveedorSesion.");
  return sesion;
}

/** Consulta la cookie en el servidor antes de mostrar contenido privado. */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [errorSalida, setErrorSalida] = useState<ErrorApi | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const redirigido = useRef(false);
  const redirigir = useCallback((expirada = false) => {
    if (redirigido.current) return;
    redirigido.current = true;
    router.replace(destinoLogin(expirada));
    router.refresh();
  }, [router]);
  const identidad = useConsulta("sesion-cookie", (signal) => api.autenticacion.sesionActual({ signal }));

  const { datos, error: errorConsulta, recargar } = identidad;
  useEffect(() => { limpiarSesionAnterior(); }, []);
  useEffect(() => {
    if (errorConsulta?.estado === 401) redirigir(true);
    const sesion = datos;
    if (!sesion) return;
    if (sesion.datos.role.name === "CLIENT") { router.replace("/cuenta"); return; }
    const temporizador = window.setTimeout(() => redirigir(true), Math.max(0, sesion.expiresAt - Date.now()));
    const verificar = () => { recargar(); };
    window.addEventListener("focus", verificar);
    return () => { window.clearTimeout(temporizador); window.removeEventListener("focus", verificar); };
  }, [datos, errorConsulta, recargar, redirigir, router]);

  const cerrarSesion = useCallback(async () => {
    if (cerrando) return;
    setCerrando(true);
    setErrorSalida(null);
    try { await api.autenticacion.cerrarSesion(); redirigir(); }
    catch (error) { setErrorSalida(aErrorApi(error)); setCerrando(false); }
  }, [cerrando, redirigir]);
  const revisarError = useCallback((error: unknown) => {
    if (error instanceof ErrorApi && error.estado === 401) redirigir(true);
  }, [redirigir]);

  if (identidad.error) return <div>
    <MensajeError error={identidad.error} titulo="No pudimos verificar tu sesión" onReintentar={identidad.recargar} />
    <Button className="mt-4" onClick={() => { void cerrarSesion(); }}>Cerrar sesión</Button>
    {errorSalida && <MensajeError error={errorSalida} titulo="No pudimos cerrar la sesión" />}
  </div>;
  if (!identidad.datos || identidad.datos.datos.role.name === "CLIENT" || cerrando) return <EstadoCarga mensaje="Verificando la sesión…" />;
  const usuario = identidad.datos.datos;
  return <Contexto.Provider value={{ token: "", usuario, cerrarSesion: () => { void cerrarSesion(); }, revisarError }}>
    {errorSalida && <MensajeError error={errorSalida} titulo="No pudimos cerrar la sesión" />}
    <MarcoPanel usuario={usuario} cerrarSesion={() => { void cerrarSesion(); }}>{children}</MarcoPanel>
  </Contexto.Provider>;
}
