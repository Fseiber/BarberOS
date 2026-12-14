type EntornoBackend = { NODE_ENV?: string | undefined; BARBEROS_API_URL?: string | undefined };

/** Compartida por rewrites y llamadas SSR; nunca acepta credenciales ni rutas en el origen. */
export function obtenerUrlBackend(env: EntornoBackend): string {
  const value = env.BARBEROS_API_URL;
  if (env.NODE_ENV === "production" && !value?.trim()) {
    throw new Error("BARBEROS_API_URL es obligatoria en producción (origen HTTPS del backend, sin /api).");
  }
  const raw = value ?? "http://127.0.0.1:3000";
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password
      || url.search || url.hash || url.pathname !== "/") throw new Error();
    if (env.NODE_ENV === "production" && (url.protocol !== "https:"
      || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) throw new Error();
    return url.origin;
  } catch {
    throw new Error("BARBEROS_API_URL debe ser un origen HTTP(S) válido, sin credenciales, ruta, query ni fragmento; producción exige HTTPS remoto.");
  }
}
