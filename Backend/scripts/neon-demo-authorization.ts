import { createHash } from "node:crypto";
import { validateNeonConnections, NeonConfigError } from "./neon-config";

export const NEON_INITIAL_DATA_SCOPE = "BarberOS/Fase8.4/initial-data";
export type NeonDemoAuthorization = { scope: string; targetFingerprint: string };

export function neonDemoFingerprint(raw: string) {
  const url = new URL(raw);
  return createHash("sha256").update(url.hostname.replace(/-pooler(?=\.)/, "") + url.pathname + url.username).digest("hex");
}

export function authorizedNeonDemoConnection(env: NodeJS.ProcessEnv, authorization: NeonDemoAuthorization) {
  try {
    const raw = env["DEMO_DATABASE_URL"];
    if (!raw || authorization.scope !== NEON_INITIAL_DATA_SCOPE
      || env["NEON_INITIAL_DATA_CONFIRM"] !== NEON_INITIAL_DATA_SCOPE
      || authorization.targetFingerprint !== neonDemoFingerprint(raw)) throw new Error();
    const direct = new URL(raw);
    direct.hostname = direct.hostname.replace(/-pooler(?=\.)/, "");
    const pooled = new URL(direct);
    pooled.hostname = pooled.hostname.replace(/^(ep-[^.]+)\./, "$1-pooler.");
    validateNeonConnections({ DATABASE_URL: pooled.toString(), DIRECT_DATABASE_URL: direct.toString() });
    return raw;
  } catch {
    throw new NeonConfigError("La carga inicial requiere autorización externa de fase 8.4 para este destino Neon exacto y confirmación explícita. No se autorizó otro destino.");
  }
}
