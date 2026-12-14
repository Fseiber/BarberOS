const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateNeonConnections, loadNeonConnections, checkNeonConnections, neonMigrationEnvironment } = require("../scripts/neon-config.ts");

// Credenciales y dominios ficticios. Nunca se abre neon.env real ni un cliente PostgreSQL.
const direct = "postgresql://fixture:fixture-only@ep-fixture.us-east-2.aws.neon.tech/demo?sslmode=require";
const pooled = direct.replace("ep-fixture.", "ep-fixture-pooler.");
const pair = { DATABASE_URL: pooled, DIRECT_DATABASE_URL: direct };

test("valida pooled/directa del mismo destino y carga solo el archivo externo", () => {
  assert.deepEqual(validateNeonConnections(pair), pair);
  let opened;
  const loaded = loadNeonConnections((file) => {
    opened = file;
    return `DATABASE_URL=${JSON.stringify(pooled)}\nDIRECT_DATABASE_URL=${JSON.stringify(direct)}\n`;
  });
  assert.deepEqual(loaded, pair);
  assert.match(opened, /BarberOS[\\/]local-secrets[\\/]neon\.env$/);
  assert.throws(() => loadNeonConnections(() => { throw new Error(direct); }),
    (error) => error.message.includes("archivo privado") && !error.message.includes("fixture-only"));
});

for (const values of [
  {}, { ...pair, DATABASE_URL: direct }, { ...pair, DIRECT_DATABASE_URL: pooled },
  { ...pair, DATABASE_URL: pooled.replace("demo?", "otra?") },
  { ...pair, DIRECT_DATABASE_URL: direct.replace("ep-fixture.", "ep-otro.") },
  { ...pair, DIRECT_DATABASE_URL: direct.replace("fixture-only@", "otra@") },
  { ...pair, DIRECT_DATABASE_URL: direct.replace("sslmode=require", "sslmode=disable") },
  { ...pair, DIRECT_DATABASE_URL: direct + "&host=localhost" },
  { DATABASE_URL: "postgresql://localhost/barberos", DIRECT_DATABASE_URL: "postgresql://localhost/barberos" },
]) {
  test("rechaza destino incompleto, local, inconsistente o sin TLS", () => {
    assert.throws(() => validateNeonConnections(values),
      (error) => error.message.includes("neon.env") && !error.message.includes("fixture-only"));
  });
}

function mockClient({ wrongDatabase = false, fail = false } = {}) {
  const calls = [];
  let clients = 0, ended = 0;
  return { calls, ended: () => ended, create: () => {
    const i = clients++;
    return {
      async connect() { calls.push("CONNECT"); },
      async query(sql) {
        calls.push(sql);
        if (fail && sql.startsWith("SELECT")) throw new Error(direct);
        if (sql.includes("current_database() AS database")) return { rows: [{
          database: wrongDatabase && i ? "otra" : "demo", role: "fixture", version: "180000", read_only: "on", db_oid: "123",
        }] };
        if (sql.includes("has_database_privilege")) return { rows: [{ database_create: true, schema_create: true,
          btree_gist: true, gist: true, timezone: true, public_tables: 0 }] };
        return { rows: [] };
      },
      async end() { ended++; },
    };
  } };
}

test("comprobación read-only sin DDL/DML y resultado sin URLs o identificadores privados", async () => {
  const mock = mockClient();
  const result = await checkNeonConnections(pair, mock.create);
  assert.equal(result.sameDatabase, true);
  assert.equal(result.readyForInitialMigrations, true);
  assert.equal(mock.ended(), 2);
  assert.equal(mock.calls.filter((s) => s === "BEGIN READ ONLY").length, 2);
  assert.equal(mock.calls.filter((s) => s === "ROLLBACK").length, 2);
  assert.ok(mock.calls.every((s) => ["CONNECT", "BEGIN READ ONLY", "ROLLBACK"].includes(s) || s.startsWith("SELECT ") || s.startsWith("SET LOCAL statement_timeout")));
  assert.ok(!JSON.stringify(result).includes("fixture"));
  assert.ok(!JSON.stringify(result).includes("postgresql://"));
});

test("errores y discrepancias se cierran sin filtrar credenciales", async () => {
  for (const options of [{ wrongDatabase: true }, { fail: true }]) {
    const mock = mockClient(options);
    await assert.rejects(checkNeonConnections(pair, mock.create),
      (error) => !error.message.includes("fixture-only") && !error.message.includes("postgresql://"));
    assert.ok(mock.ended() >= 1);
  }
});

test("entorno futuro de migración sustituye solo el proceso hijo; no usa PostgreSQL local", () => {
  const local = { LOCALAPPDATA: "C:/fixture-localappdata", DATABASE_URL: "postgresql://localhost/barberos", NODE_ENV: "development" };
  const original = { ...local };
  const next = neonMigrationEnvironment(pair, local);
  assert.deepEqual(local, original);
  assert.equal(next.DATABASE_URL, pooled);
  assert.equal(next.DIRECT_DATABASE_URL, direct);
  assert.equal(next.NODE_ENV, "production");
  assert.match(next.DOTENV_CONFIG_PATH, /BarberOS[\\/]local-secrets[\\/]neon\.env$/);
});
