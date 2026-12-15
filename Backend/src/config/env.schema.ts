import { z } from "zod";
import { esPostgresProduccion, esProxyConfiable, postgresUrl } from "./production";

const secretoJwt = z.string().refine((value) => {
  const bytes = Buffer.from(value, "base64");
  return bytes.length >= 32 && bytes.length <= 64 && bytes.toString("base64") === value;
}, "JWT_SECRET debe contener entre 32 y 64 bytes aleatorios codificados en base64.");

export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: postgresUrl,
  JWT_SECRET: secretoJwt,
  JWT_ISSUER: z.string().trim().min(1).max(100).default("barberos-api"),
  JWT_AUDIENCE: z.string().trim().min(1).max(100).default("barberos-admin"),
  // El default conserva la exigencia anterior: socket siempre debe elegirse explícitamente.
  TRUST_PROXY_MODE: z.enum(["socket", "cidr"]).default("cidr"),
  AUTH_ALLOWED_ORIGINS: z.string().default("http://127.0.0.1:3001,http://localhost:3001")
    .transform((value) => value.split(",").map((origin) => origin.trim()))
    .pipe(z.array(z.url().refine((value) => {
      try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) && url.origin === value;
      } catch { return false; }
    }, "Usar orígenes exactos sin rutas ni barra final.")).min(1)),
  TRUST_PROXY_CIDRS: z.string().default("")
    .transform((value) => value.trim() ? value.split(",").map((cidr) => cidr.trim()) : [])
    .pipe(z.array(z.string().refine(esProxyConfiable, "Usar IPs/CIDR explícitas y acotadas de proxies confiables."))),
}).superRefine((value, ctx) => {
  if (value.TRUST_PROXY_MODE === "socket" && value.TRUST_PROXY_CIDRS.length) {
    ctx.addIssue({ code: "custom", path: ["TRUST_PROXY_CIDRS"], message: "En modo socket omitir TRUST_PROXY_CIDRS o dejarlo vacío." });
  }
  if (value.NODE_ENV !== "production") return;
  if (postgresUrl.safeParse(value.DATABASE_URL).success && !esPostgresProduccion(value.DATABASE_URL)) {
    ctx.addIssue({ code: "custom", path: ["DATABASE_URL"], message: "Producción requiere PostgreSQL remoto con sslmode=require o verificación TLS más estricta." });
  }
  if (value.AUTH_ALLOWED_ORIGINS.some((origin) => !origin.startsWith("https://"))) {
    ctx.addIssue({ code: "custom", path: ["AUTH_ALLOWED_ORIGINS"], message: "En producción se requieren orígenes HTTPS explícitos." });
  }
  if (value.TRUST_PROXY_MODE === "cidr" && !value.TRUST_PROXY_CIDRS.length) {
    ctx.addIssue({ code: "custom", path: ["TRUST_PROXY_CIDRS"], message: "Configurar los proxies de ingreso confiables antes de iniciar en producción." });
  }
});

export function errorConfiguracion(error: z.ZodError) {
  // Sin valores recibidos ni mensajes de drivers/URL que puedan contener credenciales.
  return "Variables de entorno inválidas: " + error.issues.map((issue) =>
    issue.path.join(".") + ": " + issue.message).join("; ");
}
