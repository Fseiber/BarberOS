import { isIP } from "node:net";
import type { Request } from "express";
import { ipKeyGenerator } from "express-rate-limit";

/** Canoniza IPv6 y convierte también IPv4-mapped hexadecimal a IPv4. */
export function normalizarIp(address: string | undefined): string | undefined {
  if (!address) return undefined;
  const version = isIP(address);
  if (version === 4) return address;
  if (version !== 6) return undefined;
  // El identificador de interfaz no cambia la identidad de la dirección IPv6.
  const withoutScope = address.split("%")[0]!;
  const canonical = new URL(`http://[${withoutScope}]/`).hostname.slice(1, -1);
  const mapped = /^::ffff:([\da-f]+):([\da-f]+)$/.exec(canonical);
  if (!mapped) return canonical;
  const high = parseInt(mapped[1]!, 16), low = parseInt(mapped[2]!, 16);
  return [high >>> 8, high & 255, low >>> 8, low & 255].join(".");
}

/** La configuración efectiva de Express determina la fuente; jamás se leen headers aquí. */
export function claveIpLimitador(req: Request): string {
  const address = req.app.get("trust proxy") === false ? req.socket.remoteAddress : req.ip;
  const normalized = normalizarIp(address);
  // Una IP ausente/inválida comparte cuota: nunca una clave aleatoria ni headers de fallback.
  return normalized ? ipKeyGenerator(normalized) : "unknown-peer";
}
