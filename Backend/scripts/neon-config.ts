import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "dotenv";
import { Client } from "pg";

export class NeonConfigError extends Error {}
export type NeonConnections = { DATABASE_URL: string; DIRECT_DATABASE_URL: string };

export function validateNeonConnections(values: Record<string, string | undefined>): NeonConnections {
  try {
    const pooled = new URL(values["DATABASE_URL"] ?? "");
    const direct = new URL(values["DIRECT_DATABASE_URL"] ?? "");
    for (const url of [pooled, direct]) {
      if (!["postgres:", "postgresql:"].includes(url.protocol)
        || !/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(url.hostname)
        || !url.username || !url.password || url.pathname.length < 2 || url.hash
        || !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") ?? "")) throw new Error();
      const allowedParameters = new Set(["sslmode", "channel_binding", "connect_timeout", "schema", "application_name"]);
      for (const key of url.searchParams.keys()) if (!allowedParameters.has(key)) throw new Error();
    }
    if (!pooled.hostname.split(".")[0]!.endsWith("-pooler")
      || direct.hostname.split(".")[0]!.endsWith("-pooler")
      || pooled.hostname.replace(/-pooler(?=\.)/, "") !== direct.hostname
      || (["pathname", "username", "password", "port"] as const).some((key) =>
        pooled[key] !== direct[key])) throw new Error();
    return { DATABASE_URL: pooled.toString(), DIRECT_DATABASE_URL: direct.toString() };
  } catch {
    throw new NeonConfigError("neon.env debe contener una conexión pooled y otra directa del mismo endpoint, base y usuario de Neon, con credenciales iguales y TLS.");
  }
}

export function neonSecretsPath(localAppData = process.env["LOCALAPPDATA"]) {
  if (!localAppData) throw new NeonConfigError("LOCALAPPDATA no está disponible; no se cargó ningún archivo del repositorio.");
  return join(localAppData, "BarberOS", "local-secrets", "neon.env");
}

export function loadNeonConnections(read: (file: string) => string = (file) => readFileSync(file, "utf8")) {
  let text: string;
  try { text = read(neonSecretsPath()); }
  catch { throw new NeonConfigError("No se pudo leer el archivo privado neon.env; revisar existencia y permisos."); }
  return validateNeonConnections(parse(text));
}

type ReadonlyClient = {
  connect: () => Promise<unknown>;
  query: (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;
  end: () => Promise<void>;
};

export function neonReadonlyClient(connection: string): ReadonlyClient {
  const url = new URL(connection);
  // La validación TLS es explícita; los parámetros de URL no pueden desactivarla.
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert", "sslpassword", "options"]) url.searchParams.delete(key);
  const client = new Client({ connectionString: url.toString(),
    ssl: { rejectUnauthorized: true, servername: url.hostname }, enableChannelBinding: true,
    connectionTimeoutMillis: 15000, query_timeout: 15000, application_name: "barberos-neon-readonly-check" });
  client.on("error", () => { /* El error se informa sin detalles de conexión. */ });
  return client;
}

export async function checkNeonConnections(
  connections: NeonConnections,
  createClient: (url: string) => ReadonlyClient = neonReadonlyClient,
) {
  const validated = validateNeonConnections(connections);
  const identities: Record<string, unknown>[] = [];
  const summaries = [];
  for (const connection of [validated.DATABASE_URL, validated.DIRECT_DATABASE_URL]) {
    const client = createClient(connection);
    try {
      await client.connect();
      await client.query("BEGIN READ ONLY");
      await client.query("SET LOCAL statement_timeout = '10s'");
      const identity = (await client.query("SELECT current_database() AS database, current_user AS role, current_setting('server_version_num') AS version, current_setting('transaction_read_only') AS read_only, (SELECT oid::text FROM pg_database WHERE datname=current_database()) AS db_oid")).rows[0];
      const capabilities = (await client.query("SELECT has_database_privilege(current_user,current_database(),'CREATE') AS database_create, has_schema_privilege(current_user,'public','CREATE') AS schema_create, EXISTS(SELECT 1 FROM pg_available_extension_versions WHERE name='btree_gist' AND trusted) AS btree_gist, EXISTS(SELECT 1 FROM pg_am WHERE amname='gist') AS gist, EXISTS(SELECT 1 FROM pg_timezone_names WHERE name='America/Argentina/Buenos_Aires') AS timezone, (SELECT count(*)::int FROM pg_tables WHERE schemaname='public') AS public_tables")).rows[0];
      if (!identity || !capabilities || identity["read_only"] !== "on") throw new Error();
      identities.push(identity);
      summaries.push({ connected: true, tlsVerified: true, readOnly: true,
        serverMajor: Math.floor(Number(identity["version"]) / 10000),
        databaseCreate: capabilities["database_create"] === true,
        schemaCreate: capabilities["schema_create"] === true,
        btreeGistAvailable: capabilities["btree_gist"] === true,
        gist: capabilities["gist"] === true, timezone: capabilities["timezone"] === true,
        publicTables: Number(capabilities["public_tables"]) });
      await client.query("ROLLBACK");
    } catch {
      throw new NeonConfigError("Falló la comprobación Neon de solo lectura. No se ejecutaron migraciones ni escrituras; revisar credenciales, red y TLS.");
    } finally { await client.end().catch(() => {}); }
  }
  const sameDatabase = ["database", "role", "db_oid"].every((key) => identities[0]![key] === identities[1]![key]);
  if (!sameDatabase) throw new NeonConfigError("Las conexiones no identificaron la misma base y usuario. No continuar con migraciones.");
  return { pooled: summaries[0]!, direct: summaries[1]!, sameEndpoint: true, sameDatabase,
    readyForInitialMigrations: summaries.every((s) => s.databaseCreate && s.schemaCreate && s.btreeGistAvailable && s.gist && s.timezone && s.publicTables === 0) };
}

export function neonMigrationEnvironment(connections: NeonConnections, current: NodeJS.ProcessEnv) {
  return { ...current, ...validateNeonConnections(connections), NODE_ENV: "production",
    DOTENV_CONFIG_PATH: neonSecretsPath(current["LOCALAPPDATA"]) };
}
