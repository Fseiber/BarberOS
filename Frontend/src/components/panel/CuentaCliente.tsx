"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useConsulta } from "@/hooks/useConsulta";
import { api, aErrorApi, type ErrorApi } from "@/lib/api";
import { destinoLogin, destinoSesion, limpiarSesionAnterior } from "@/lib/sesion";
import { Button } from "@/components/ui/Button";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { MensajeError } from "@/components/ui/MensajeError";

export function CuentaCliente() {
  const router = useRouter();
  const sesion = useConsulta("cuenta-cookie", (signal) => api.autenticacion.sesionActual({ signal }));
  const [error, setError] = useState<ErrorApi | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const { datos, error: errorConsulta, recargar } = sesion;
  useEffect(() => { limpiarSesionAnterior(); }, []);
  useEffect(() => {
    if (errorConsulta?.estado === 401) router.replace(destinoLogin(true));
    if (!datos) return;
    if (datos.datos.role.name !== "CLIENT") { router.replace(destinoSesion(datos.datos.role.name)); return; }
    const timer = window.setTimeout(() => router.replace(destinoLogin(true)), Math.max(0, datos.expiresAt - Date.now()));
    const revisar = () => { recargar(); };
    window.addEventListener("focus", revisar);
    return () => { window.clearTimeout(timer); window.removeEventListener("focus", revisar); };
  }, [datos, errorConsulta, recargar, router]);
  if (sesion.error) return <MensajeError error={sesion.error} titulo="No pudimos verificar tu cuenta" onReintentar={sesion.recargar} />;
  if (!datos || datos.datos.role.name !== "CLIENT" || cerrando) return <EstadoCarga mensaje="Verificando tu cuenta…" />;
  return <div>
    <h1 className="font-display text-4xl">Hola, {datos.datos.name}</h1>
    <p className="mt-4 text-sm leading-7 text-muted">Tu sesión está iniciada.</p>
    <Link href="/reservar" className="mt-6 inline-block text-accent underline underline-offset-4">Reservar un turno</Link>
    {error && <MensajeError error={error} titulo="No pudimos cerrar la sesión" />}
    <Button className="public-secondary mt-6 w-full" onClick={async () => {
      setCerrando(true);
      setError(null);
      try { await api.autenticacion.cerrarSesion(); router.replace(destinoLogin()); router.refresh(); }
      catch (cause) { setError(aErrorApi(cause)); setCerrando(false); }
    }}>Cerrar sesión</Button>
  </div>;
}
