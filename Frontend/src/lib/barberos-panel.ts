import { api } from "@/lib/api";
import type { BarberoAdmin, DatosCuentaBarbero, DatosEditarBarbero, RespuestaPaginada, UsuarioAdmin } from "@/types/api";

export type CamposBarbero = { displayName: string; bio: string };
export type ErroresBarbero = Partial<Record<keyof CamposBarbero | "userId", string>>;

/** Refleja barbers.schemas.ts; el servidor sigue validando. */
export function validarBarbero(campos: CamposBarbero) {
  const displayName = campos.displayName.trim();
  const bio = campos.bio.trim();
  const errores: ErroresBarbero = {};
  if (!displayName || displayName.length > 100 || displayName.includes("\0")) errores.displayName = "Ingresá un nombre visible de entre 1 y 100 caracteres.";
  if (bio.length > 500 || bio.includes("\0")) errores.bio = "La biografía admite hasta 500 caracteres.";
  return { datos: { displayName, bio: bio || null }, errores };
}

/** Solo los campos que cambiaron; null si no hay cambios (la API exige al menos uno). */
export function cambiosBarbero(original: BarberoAdmin, datos: { displayName: string; bio: string | null }): DatosEditarBarbero | null {
  const cambios: DatosEditarBarbero = {};
  if (datos.displayName !== original.displayName) cambios.displayName = datos.displayName;
  if (datos.bio !== (original.bio ?? null)) cambios.bio = datos.bio;
  return Object.keys(cambios).length ? cambios : null;
}

/** Solo BARBER habilitados sin perfil, incluyendo perfiles inactivos. La API revalida al vincular. */
export function usuariosSinPerfil(usuarios: UsuarioAdmin[], barberos: BarberoAdmin[]) {
  const conPerfil = new Set(barberos.map((b) => b.userId));
  return usuarios.filter((u) => u.enabled && u.role?.name === "BARBER" && u.barberProfile === null && !conPerfil.has(u.id));
}

export function validarCuentaBarbero(datos: DatosCuentaBarbero) {
  const errores: Partial<Record<keyof DatosCuentaBarbero, string>> = {};
  for (const campo of ["name", "surname"] as const) {
    if (!datos[campo].trim() || datos[campo].trim().length > 100 || datos[campo].includes("\0")) errores[campo] = "Ingresá entre 1 y 100 caracteres.";
  }
  if (datos.email.trim().length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(datos.email.trim())) errores.email = "Ingresá un correo válido.";
  if (datos.password.length < 12 || datos.password.length > 128 || !datos.password.trim() || new TextEncoder().encode(datos.password).length > 72) {
    errores.password = "Usá al menos 12 caracteres y como máximo 72 bytes UTF-8. Recomendamos una contraseña aleatoria de un gestor.";
  }
  return errores;
}

export function filtrarBarberos(barberos: BarberoAdmin[], busqueda: string, estado: "todos" | "activos" | "inactivos") {
  const texto = normalizar(busqueda);
  return barberos.filter((b) => (estado === "todos" || b.active === (estado === "activos")) && normalizar(b.displayName).includes(texto));
}

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/gu, "").trim().toLowerCase().replace(/\s+/gu, " ");
}

export async function todasLasPaginas<T>(signal: AbortSignal, pedir: (pagina: number) => Promise<RespuestaPaginada<T>>) {
  const datos: T[] = [];
  let pagina = 1;
  let total = 1;
  do {
    signal.throwIfAborted();
    const respuesta = await pedir(pagina);
    datos.push(...respuesta.datos);
    total = respuesta.paginacion.totalPaginas;
    pagina++;
  } while (pagina <= total);
  return datos;
}

export function consultarBarberosAdmin(token: string, signal: AbortSignal) {
  return todasLasPaginas(signal, (pagina) => api.panel.listarBarberos(token, { pagina, limite: 100 }, { signal }));
}

export function consultarUsuarios(token: string, signal: AbortSignal) {
  return todasLasPaginas(signal, (pagina) => api.panel.listarUsuarios(token, { pagina, limite: 100 }, { signal }));
}
