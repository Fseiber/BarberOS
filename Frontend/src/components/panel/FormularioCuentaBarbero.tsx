"use client";

import { useRef, useState, type FormEvent } from "react";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { Button } from "@/components/ui/Button";
import { MensajeError } from "@/components/ui/MensajeError";
import { aErrorApi, api, type ErrorApi } from "@/lib/api";
import { validarCuentaBarbero } from "@/lib/barberos-panel";
import type { DatosCuentaBarbero, UsuarioAdmin } from "@/types/api";

/** Contraseña solo en memoria del formulario y en el POST autenticado; nunca se persiste en el navegador. */
export function FormularioCuentaBarbero({ alCrear, alProcesar, cerrar }: {
  alCrear: (usuario: UsuarioAdmin) => void; alProcesar: (valor: boolean) => void; cerrar: () => void;
}) {
  const { token, revisarError } = useSesion();
  const [datos, setDatos] = useState<DatosCuentaBarbero>({ name: "", surname: "", email: "", password: "" });
  const [errores, setErrores] = useState<Partial<Record<keyof DatosCuentaBarbero, string>>>({});
  const [error, setError] = useState<ErrorApi | null>(null);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enCurso.current) return;
    const fallos = validarCuentaBarbero(datos);
    setErrores(fallos);
    if (Object.keys(fallos).length) return;
    enCurso.current = true; setGuardando(true); alProcesar(true); setError(null);
    try {
      const cuenta = await api.panel.crearCuentaBarbero(token, {
        ...datos, name: datos.name.trim(), surname: datos.surname.trim(), email: datos.email.trim().toLowerCase(),
      });
      setDatos({ name: "", surname: "", email: "", password: "" });
      alCrear(cuenta);
    } catch (causa) {
      revisarError(causa); setError(aErrorApi(causa));
      setDatos((actual) => ({ ...actual, password: "" }));
    } finally { enCurso.current = false; setGuardando(false); alProcesar(false); }
  }
  return <form className="mt-5 space-y-4 rounded-xl border border-line p-4" onSubmit={(evento) => void enviar(evento)} noValidate>
    <h3 className="font-semibold">1. Crear cuenta BARBER</h3>
    <p className="text-sm leading-6 text-muted">Compartí el acceso por un canal privado. Guardá la contraseña en un gestor: no se mostrará después. Crear la cuenta no crea todavía el perfil.</p>
    <fieldset disabled={guardando} className="grid min-w-0 gap-4 sm:grid-cols-2">
      {([ ["name", "Nombre", "text", "given-name"], ["surname", "Apellido", "text", "family-name"],
        ["email", "Correo de acceso", "email", "off"], ["password", "Contraseña segura", "password", "new-password"] ] as const).map(([campo, etiqueta, tipo, completar]) =>
        <label key={campo} className="panel-filter" htmlFor={"cuenta-barbero-" + campo}>{etiqueta}
          <input id={"cuenta-barbero-" + campo} type={tipo} autoComplete={completar} className="panel-control" value={datos[campo]}
            maxLength={campo === "password" ? 128 : campo === "email" ? 255 : 100} aria-invalid={!!errores[campo]}
            aria-describedby={errores[campo] ? "error-cuenta-" + campo : undefined}
            onChange={(e) => { setDatos((actual) => ({ ...actual, [campo]: e.target.value })); setErrores((actual) => ({ ...actual, [campo]: undefined })); }} />
          {errores[campo] && <span id={"error-cuenta-" + campo} className="text-sm text-red-200">{errores[campo]}</span>}
        </label>)}
    </fieldset>
    <p className="text-xs text-muted">Mínimo 12 caracteres; máximo 72 bytes UTF-8. Usá una contraseña única y aleatoria.</p>
    {error && <MensajeError titulo="No se pudo crear la cuenta. Revisá si el correo ya existe antes de reintentar." error={error} />}
    <div className="flex flex-wrap gap-3">
      <Button type="submit" disabled={guardando} aria-busy={guardando}>{guardando ? "Creando cuenta…" : "Crear cuenta BARBER"}</Button>
      <Button variant="secondary" disabled={guardando} onClick={cerrar}>Volver a cuentas existentes</Button>
    </div>
  </form>;
}
