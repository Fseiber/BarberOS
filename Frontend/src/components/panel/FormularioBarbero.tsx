"use client";

import { useRef, useState, type FormEvent } from "react";
import { useSesion } from "@/components/panel/ProveedorSesion";
import { FormularioCuentaBarbero } from "@/components/panel/FormularioCuentaBarbero";
import { Button } from "@/components/ui/Button";
import { MensajeError } from "@/components/ui/MensajeError";
import { useConsulta } from "@/hooks/useConsulta";
import { aErrorApi, api, type ErrorApi } from "@/lib/api";
import { cambiosBarbero, consultarUsuarios, usuariosSinPerfil, validarBarbero, type ErroresBarbero } from "@/lib/barberos-panel";
import type { BarberoAdmin, UsuarioAdmin } from "@/types/api";

/** Sin `barbero`: crea un perfil para una cuenta existente. Con `barbero`: edita nombre y biografía. */
export function FormularioBarbero({ barbero, barberos, alGuardar, alCrear, cerrar, alProcesar }: {
  barbero?: BarberoAdmin; barberos: BarberoAdmin[];
  alGuardar: (mensaje: string) => void; cerrar: () => void; alProcesar: (valor: boolean) => void;
  alCrear?: (perfil: BarberoAdmin) => void;
}) {
  const { token, usuario, revisarError } = useSesion();
  const [userId, setUserId] = useState("");
  const [crearCuenta, setCrearCuenta] = useState(false);
  const [creandoCuenta, setCreandoCuenta] = useState(false);
  const [cuentasCreadas, setCuentasCreadas] = useState<UsuarioAdmin[]>([]);
  const [avisoCuenta, setAvisoCuenta] = useState(false);
  const [displayName, setDisplayName] = useState(barbero?.displayName ?? "");
  const [bio, setBio] = useState(barbero?.bio ?? "");
  const [errores, setErrores] = useState<ErroresBarbero>({});
  const [error, setError] = useState<ErrorApi | null>(null);
  const [sinCambios, setSinCambios] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  const usuarios = useConsulta(barbero ? null : "usuarios-admin|" + usuario.id, async (signal) => {
    try { return await consultarUsuarios(token, signal); }
    catch (causa) { revisarError(causa); throw causa; }
  });
  const candidatos = usuariosSinPerfil([
    ...(usuarios.datos ?? []).filter((u) => !cuentasCreadas.some((nueva) => nueva.id === u.id)), ...cuentasCreadas,
  ], barberos);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enCurso.current || creandoCuenta) return;
    const { datos, errores: fallos } = validarBarbero({ displayName, bio });
    if (!barbero && !candidatos.some((u) => u.id === userId)) fallos.userId = "Elegí una cuenta BARBER habilitada sin perfil asociado.";
    setErrores(fallos); setSinCambios(false);
    if (Object.keys(fallos).length) return;
    const cambios = barbero ? cambiosBarbero(barbero, datos) : null;
    if (barbero && !cambios) { setSinCambios(true); return; }
    enCurso.current = true; setGuardando(true); alProcesar(true); setError(null);
    try {
      if (barbero) {
        await api.panel.editarBarbero(token, barbero.id, cambios!);
        alGuardar("Perfil actualizado correctamente.");
      } else {
        const perfil = await api.panel.crearBarbero(token, { userId, ...datos });
        if (alCrear) alCrear(perfil);
        else alGuardar("Perfil creado. Asignale servicios y configurá su horario para que reciba reservas.");
      }
    } catch (causa) { revisarError(causa); setError(aErrorApi(causa)); }
    finally { enCurso.current = false; setGuardando(false); alProcesar(false); }
  }

  const id = barbero ? "-" + barbero.id : "-nuevo";
  return (
    <section className="my-6 rounded-2xl border border-line bg-surface p-5 sm:p-7" aria-labelledby={"titulo-barbero" + id}>
      <h2 id={"titulo-barbero" + id} className="text-xl font-semibold">{barbero ? "Editar perfil" : "Nuevo perfil de barbero"}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{barbero ? "Los cambios se envían únicamente al guardar."
        : "Creá una cuenta BARBER o elegí una existente sin perfil. Después asigná servicios y configurá horarios."}</p>
      {!barbero && <>
        {avisoCuenta && <p role="status" className="panel-success mt-4">Cuenta BARBER creada y seleccionada. Completá el nombre visible y pulsá Crear perfil. Si falla la vinculación, reutilizá esta cuenta.</p>}
        {!crearCuenta && <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="secondary" disabled={guardando} onClick={() => setCrearCuenta(true)}>Crear nueva cuenta BARBER</Button>
          <Button variant="secondary" disabled={guardando || usuarios.cargando} onClick={usuarios.recargar}>Actualizar cuentas</Button>
        </div>}
        {crearCuenta && <FormularioCuentaBarbero cerrar={() => setCrearCuenta(false)} alProcesar={(valor) => { setCreandoCuenta(valor); alProcesar(valor); }}
          alCrear={(cuenta) => { setCuentasCreadas((actual) => [...actual, cuenta]); setUserId(cuenta.id); setCrearCuenta(false); setAvisoCuenta(true);
            setErrores({}); setDisplayName((actual) => actual || cuenta.name); usuarios.recargar(); }} />}
      </>}
      <form className="mt-6 space-y-5" onSubmit={(e) => void enviar(e)} noValidate>
        <fieldset disabled={guardando || crearCuenta} className="grid min-w-0 gap-5">
          {!barbero && <label className="panel-filter" htmlFor={"barbero-usuario" + id}>Cuenta
            <select id={"barbero-usuario" + id} className="panel-control" value={userId} aria-invalid={!!errores.userId}
              onChange={(e) => { setUserId(e.target.value); setErrores((x) => ({ ...x, userId: undefined })); }}>
              <option value="">{usuarios.cargando ? "Cargando cuentas…" : "Elegí una cuenta"}</option>
              {candidatos.map((u) => <option key={u.id} value={u.id}>{u.name} {u.surname} · {u.email}</option>)}
            </select>
            {errores.userId && <span className="text-sm text-red-200">{errores.userId}</span>}
            {usuarios.datos && !candidatos.length && <span className="text-sm text-amber-100">No hay cuentas BARBER elegibles. Creá una con el botón superior. El registro público crea CLIENT.</span>}
          </label>}
          {usuarios.error && <MensajeError titulo="No pudimos cargar las cuentas" error={usuarios.error} onReintentar={usuarios.recargar} />}
          <label className="panel-filter" htmlFor={"barbero-nombre" + id}>Nombre visible
            <input id={"barbero-nombre" + id} className="panel-control" maxLength={100} value={displayName} aria-invalid={!!errores.displayName}
              onChange={(e) => { setDisplayName(e.target.value); setErrores((x) => ({ ...x, displayName: undefined })); }} />
            {errores.displayName && <span className="text-sm text-red-200">{errores.displayName}</span>}
          </label>
          <label className="panel-filter" htmlFor={"barbero-bio" + id}>Biografía (opcional)
            <textarea id={"barbero-bio" + id} className="panel-control min-h-24 resize-y" maxLength={500} value={bio} aria-invalid={!!errores.bio}
              onChange={(e) => { setBio(e.target.value); setErrores((x) => ({ ...x, bio: undefined })); }} />
            {errores.bio && <span className="text-sm text-red-200">{errores.bio}</span>}
          </label>
        </fieldset>
        {sinCambios && <p role="status" className="rounded-lg border border-line p-4 text-sm">No hay cambios para guardar.</p>}
        {error && <MensajeError error={error} titulo="No se pudo guardar el perfil" />}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={guardando || crearCuenta} aria-busy={guardando}>{guardando ? "Guardando…" : barbero ? "Guardar cambios" : "Crear perfil"}</Button>
          <Button variant="secondary" disabled={guardando || creandoCuenta} onClick={cerrar}>Cerrar formulario</Button>
        </div>
      </form>
    </section>
  );
}
