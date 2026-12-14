import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { esquemaAdministradorInicial } from "../src/modules/auth/auth.schemas";
import { esquemaContrasenaNueva } from "../src/modules/auth/passwords";
import { demoBarbers, demoConnection } from "./demo-seed";
import { initializeNeonDemo } from "./neon-initial-data";
import { loadNeonConnections, neonSecretsPath, NeonConfigError } from "./neon-config";
import { NEON_INITIAL_DATA_SCOPE, neonDemoFingerprint, type NeonDemoAuthorization } from "./neon-demo-authorization";

async function main() {
  const connections = loadNeonConnections();
  const directory = join(neonSecretsPath(), "..");
  const authorization = JSON.parse(readFileSync(join(directory, "neon-initial-data-authorization.json"), "utf8")) as NeonDemoAuthorization;
  const env: NodeJS.ProcessEnv = { NODE_ENV: "production", DEMO_DATABASE_URL: connections.DIRECT_DATABASE_URL,
    NEON_INITIAL_DATA_CONFIRM: NEON_INITIAL_DATA_SCOPE };
  const raw = demoConnection(env, authorization);
  const targetFingerprint = neonDemoFingerprint(raw);
  const credentialsPath = join(directory, "neon-demo-credentials.json");
  let credentials: { targetFingerprint: string; administrator: { name: string; surname: string; email: string; password: string };
    barbers: { name: string; email: string; password: string }[] };
  try {
    credentials = JSON.parse(readFileSync(credentialsPath, "utf8"));
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") throw error;
    credentials = { targetFingerprint, administrator: { name: "Administrador", surname: "Demo",
      email: "admin@demo.barberos.invalid", password: randomBytes(32).toString("base64url") },
      barbers: demoBarbers.map((barber) => ({ name: barber.name, email: barber.email, password: randomBytes(32).toString("base64url") })) };
    // Se guarda ANTES de escribir en Neon para no perder contraseñas tras un corte.
    writeFileSync(credentialsPath, JSON.stringify(credentials, null, 2), { flag: "wx", mode: 0o600 });
  }
  if (credentials.targetFingerprint !== targetFingerprint || credentials.barbers.length !== 4) throw new NeonConfigError("El archivo privado de credenciales pertenece a otra carga/destino.");
  esquemaAdministradorInicial.parse(credentials.administrator);
  for (const barber of demoBarbers) {
    const account = credentials.barbers.find((value) => value.name === barber.name && value.email === barber.email);
    if (!account) throw new NeonConfigError("Faltan credenciales privadas de un barbero.");
    env[barber.passwordVariable] = esquemaContrasenaNueva.parse(account.password);
  }
  const url = new URL(raw);
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert", "sslpassword", "options"]) url.searchParams.delete(key);
  const pool = new Pool({ connectionString: url.toString(), ssl: { rejectUnauthorized: true, servername: url.hostname },
    enableChannelBinding: true, connectionTimeoutMillis: 15000, max: 2 });
  pool.on("error", () => {});
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool), log: [] });
  try {
    const identity = await prisma.$queryRaw<{ database: string; role: string }[]>`SELECT current_database() AS database, current_user AS role`;
    if (identity[0]?.database !== decodeURIComponent(url.pathname.slice(1)) || identity[0]?.role !== decodeURIComponent(url.username)) throw new NeonConfigError("La identidad real de la conexión no coincide con el destino autorizado.");
    const run = JSON.parse(readFileSync(join(directory, "neon-migration-run-state.json"), "utf8")) as { migrations: { name: string; checksum: string }[] };
    const history = await prisma.$queryRaw<{ migration_name: string; checksum: string; finished: boolean; rolled_back: boolean }[]>`SELECT migration_name, checksum, finished_at IS NOT NULL AS finished, rolled_back_at IS NOT NULL AS rolled_back FROM _prisma_migrations`;
    if (run.migrations.length !== 4 || history.length !== 4 || !run.migrations.every((migration) => {
      const checksum = createHash("sha256").update(readFileSync(join(__dirname, "..", "prisma", "migrations", migration.name, "migration.sql"))).digest("hex");
      return checksum === migration.checksum && history.some((row) => row.migration_name === migration.name && row.checksum === checksum && row.finished && !row.rolled_back);
    })) throw new NeonConfigError("No coinciden las cuatro migraciones autorizadas. No se inició la carga.");
    console.log("Carga inicial Neon completada:", await initializeNeonDemo(prisma, env, authorization, credentials.administrator));
    console.log("Credenciales conservadas exclusivamente en el archivo privado externo.");
  } finally {
    await prisma.$disconnect();
    await pool.end().catch(() => {});
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof NeonConfigError ? error.message : "No se completó la carga inicial Neon. Detalles omitidos para proteger secretos; revisar el estado antes de reintentar.");
  process.exitCode = 1;
});
