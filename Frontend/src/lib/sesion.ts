import type { Rol } from "@/types/api";

export function destinoSesion(rol: Rol): string {
  return rol === "CLIENT" ? "/cuenta" : "/panel/agenda";
}

export function destinoLogin(expirada = false): string {
  return expirada ? "/panel/login?motivo=expirada" : "/panel/login";
}

/** Elimina el almacenamiento legado; nunca lee ni persiste credenciales. */
export function limpiarSesionAnterior() {
  try { sessionStorage.removeItem("barberos.panel.sesion"); } catch { /* almacenamiento bloqueado */ }
  try { localStorage.removeItem("barberos.panel.sesion"); } catch { /* almacenamiento bloqueado */ }
}
