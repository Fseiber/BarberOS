"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { MensajeError, type ErrorMostrable } from "@/components/ui/MensajeError";
import { aErrorApi, api } from "@/lib/api";
import { destinoSesion, limpiarSesionAnterior } from "@/lib/sesion";

const claseCampo = "panel-control mt-2 text-base";

export function FormularioLogin({ sesionExpirada }: { sesionExpirada: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorMostrable | null>(null);
  const enviandoRef = useRef(false);

  useEffect(() => {
    limpiarSesionAnterior();
    const controller = new AbortController();
    api.autenticacion.sesionActual({ signal: controller.signal }).then(
      ({ datos }) => { if (!controller.signal.aborted) router.replace(destinoSesion(datos.role.name)); },
      () => {},
    );
    return () => controller.abort();
  }, [router]);

  async function ingresar() {
    if (enviandoRef.current) return;
    if (!email.trim() || !password) {
      setError({ message: "Completá el correo y la contraseña.", detalles: [] });
      return;
    }
    enviandoRef.current = true;
    setEnviando(true);
    setError(null);
    try {
      const sesion = await api.autenticacion.iniciarSesion(email.trim(), password);
      setPassword("");
      router.replace(destinoSesion(sesion.usuario.role.name));
      router.refresh();
    } catch (causa) {
      const fallo = aErrorApi(causa);
      setPassword("");
      setError(
        fallo.codigo === "CREDENCIALES_INVALIDAS"
          ? { message: "Correo o contraseña incorrectos, o cuenta deshabilitada.", detalles: [] }
          : fallo.codigo === "DATOS_INVALIDOS"
            ? { message: "Revisá el formato del correo electrónico.", detalles: [] }
            : { message: fallo.message, detalles: [] },
      );
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  return (
    <form
      className="mt-10 grid gap-5"
      noValidate
      onSubmit={(evento) => { evento.preventDefault(); void ingresar(); }}
    >
      {sesionExpirada && !error && (
        <p role="status" className="rounded-sm border border-accent/40 bg-accent/10 p-4 text-sm leading-6">
          Tu sesión venció o ya no es válida. Ingresá nuevamente.
        </p>
      )}
      <label className="block text-sm">
        Correo electrónico
        <input
          className={claseCampo}
          type="email"
          autoComplete="username"
          inputMode="email"
          maxLength={255}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </label>
      <label className="block text-sm">
        Contraseña
        <input
          className={claseCampo}
          type="password"
          autoComplete="current-password"
          maxLength={1024}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      {error && <MensajeError error={error} titulo="No pudimos iniciar sesión" />}
      <Button type="submit" disabled={enviando} aria-busy={enviando} className="public-primary w-full">
        {enviando ? "Ingresando…" : "Ingresar"}
      </Button>
      <p className="text-center text-sm text-muted">¿Todavía no tenés cuenta? <Link href="/registro" className="text-accent underline underline-offset-4">Registrate</Link></p>
    </form>
  );
}
