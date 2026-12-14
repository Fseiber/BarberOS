"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { MensajeError } from "@/components/ui/MensajeError";
import { api, aErrorApi, ErrorApi } from "@/lib/api";
import { limpiarSesionAnterior } from "@/lib/sesion";

export function FormularioRegistro() {
  const router = useRouter();
  const [error, setError] = useState<ErrorApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);
  return <form className="mt-8 grid gap-5" onSubmit={async (event) => {
    event.preventDefault();
    if (ocupado.current) return;
    const form = event.currentTarget;
    const datos = new FormData(form);
    const password = String(datos.get("password") ?? "");
    if (password !== datos.get("confirmacion")) {
      setError(new ErrorApi(400, "DATOS_INVALIDOS", "Las contraseñas no coinciden."));
      return;
    }
    ocupado.current = true;
    setEnviando(true);
    setError(null);
    try {
      await api.autenticacion.registrar({ name: String(datos.get("name")), surname: String(datos.get("surname")),
        email: String(datos.get("email")), password });
      form.reset();
      limpiarSesionAnterior();
      router.replace("/cuenta");
      router.refresh();
    } catch (cause) {
      setError(aErrorApi(cause));
      form.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach((input) => { input.value = ""; });
      ocupado.current = false;
      setEnviando(false);
    }
  }}>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="text-sm">Nombre<input className="panel-control mt-2 text-base" name="name" autoComplete="given-name" maxLength={100} required /></label>
      <label className="text-sm">Apellido<input className="panel-control mt-2 text-base" name="surname" autoComplete="family-name" maxLength={100} required /></label>
    </div>
    <label className="text-sm">Correo electrónico<input className="panel-control mt-2 text-base" name="email" type="email" autoComplete="email" maxLength={255} required /></label>
    <label className="text-sm">Contraseña<input className="panel-control mt-2 text-base" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} aria-describedby="requisitos-password" required /></label>
    <p id="requisitos-password" className="text-xs leading-6 text-muted">Usá al menos 12 caracteres y hasta 72 bytes. Las letras con tilde y los símbolos pueden ocupar más de un byte.</p>
    <label className="text-sm">Repetí la contraseña<input className="panel-control mt-2 text-base" name="confirmacion" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
    {error && <MensajeError error={error} titulo="No pudimos crear tu cuenta" />}
    <Button type="submit" className="public-primary w-full" disabled={enviando} aria-busy={enviando}>{enviando ? "Creando cuenta…" : "Crear cuenta"}</Button>
    <p className="text-center text-sm text-muted">¿Ya tenés cuenta? <Link href="/panel/login" className="text-accent underline underline-offset-4">Iniciá sesión</Link></p>
  </form>;
}
