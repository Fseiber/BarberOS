// Sesión del panel interno. Solo se guarda el JWT y su vencimiento, nunca la contraseña.
// Almacenamiento: sessionStorage (por pestaña, se borra al cerrarla). Ver limitaciones en el chat de la fase D.

export type SesionGuardada = { token: string; vence: number };

const CLAVE = "barberos.panel.sesion";
const EVENTO = "barberos:sesion";

export function guardarSesion(token: string, expiresInSegundos: number) {
  // Margen de 10 s para no usar un token a punto de vencer.
  const vence = Date.now() + Math.max(0, expiresInSegundos - 10) * 1000;
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify({ token, vence }));
  } finally {
    window.dispatchEvent(new Event(EVENTO));
  }
}

export function borrarSesion() {
  try {
    sessionStorage.removeItem(CLAVE);
  } finally {
    window.dispatchEvent(new Event(EVENTO));
  }
}

/** Texto crudo, para useSyncExternalStore. */
export function leerSesionCruda(): string | null {
  try {
    return sessionStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function suscribirSesion(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  return () => window.removeEventListener(EVENTO, aviso);
}

/** Sesión válida o null si no existe, está dañada o venció. */
export function interpretarSesion(crudo: string | null): SesionGuardada | null {
  if (!crudo) return null;
  try {
    const dato = JSON.parse(crudo) as Partial<SesionGuardada>;
    if (typeof dato.token !== "string" || typeof dato.vence !== "number") return null;
    if (dato.vence <= Date.now()) return null;
    return { token: dato.token, vence: dato.vence };
  } catch {
    return null;
  }
}
