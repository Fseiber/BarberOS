import { isIP, BlockList } from "node:net";
import { z } from "zod";

export const postgresUrl = z.string().refine((value) => {
  try {
    const url = new URL(value);
    return ["postgres:", "postgresql:"].includes(url.protocol) && Boolean(url.hostname)
      && url.pathname.length > 1 && !url.hash;
  } catch { return false; }
}, "Debe ser una URL PostgreSQL válida con host y base de datos.");

export function esPostgresProduccion(value: string) {
  const url = new URL(value);
  return !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    && ["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") ?? "");
}

export function esProxyConfiable(value: string) {
  const [address, prefix, ...extra] = value.split("/");
  const version = isIP(address ?? "");
  if (!version || extra.length) return false;
  if (prefix === undefined) return true;
  // No aliases, comodines, cantidades de saltos ni redes que confíen en Internet entero.
  return /^\d+$/.test(prefix) && Number(prefix) >= (version === 4 ? 8 : 16)
    && Number(prefix) <= (version === 4 ? 32 : 128);
}

export function crearConfianzaProxy(cidrs: readonly string[]) {
  const block = new BlockList();
  for (const cidr of cidrs) {
    if (!esProxyConfiable(cidr)) throw new Error("TRUST_PROXY_CIDRS contiene una IP/CIDR inválida o demasiado amplia.");
    const [address, prefix] = cidr.split("/");
    const family = isIP(address!) === 4 ? "ipv4" : "ipv6";
    if (prefix === undefined) block.addAddress(address!, family);
    else block.addSubnet(address!, Number(prefix), family);
  }
  return (address: string) => {
    const normalized = address.startsWith("::ffff:") && isIP(address.slice(7)) === 4 ? address.slice(7) : address;
    const version = isIP(normalized);
    return Boolean(version && block.check(normalized, version === 4 ? "ipv4" : "ipv6"));
  };
}

// Prisma CLI y runtime usan conexiones independientes; no importa la conexión de la app.
export function urlMigraciones(env: NodeJS.ProcessEnv): string | undefined {
  const direct = env["DIRECT_DATABASE_URL"];
  if (env["NODE_ENV"] === "production" && !direct) {
    throw new Error("DIRECT_DATABASE_URL es obligatoria para Prisma CLI en producción.");
  }
  const value = direct ?? env["DATABASE_URL"];
  if (value === undefined) return undefined; // prisma generate local no requiere base.
  if (!postgresUrl.safeParse(value).success) throw new Error("URL PostgreSQL de migraciones inválida.");
  if (env["NODE_ENV"] === "production" && (!esPostgresProduccion(value)
    || new URL(value).hostname.includes("-pooler."))) {
    throw new Error("DIRECT_DATABASE_URL debe ser directa, remota y usar sslmode=require o verificación TLS más estricta.");
  }
  return value;
}
