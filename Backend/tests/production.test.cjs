const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const express = require("express");
const { envSchema, errorConfiguracion } = require("../src/config/env.schema.ts");
const { crearConfianzaProxy, urlMigraciones } = require("../src/config/production.ts");

const secret = randomBytes(32).toString("base64");
const good = { NODE_ENV: "production", DATABASE_URL: "postgresql://mock@db.example.invalid/demo?sslmode=require",
  JWT_SECRET: secret, AUTH_ALLOWED_ORIGINS: "https://barberos.example", TRUST_PROXY_CIDRS: "10.1.2.0/24" };

test("configuración de producción válida y defaults locales sin proxies", () => {
  assert.equal(envSchema.safeParse(good).success, true);
  const local = envSchema.parse({ DATABASE_URL: "postgresql://localhost/demo", JWT_SECRET: secret });
  assert.equal(local.NODE_ENV, "development");
  assert.equal(local.TRUST_PROXY_MODE, "cidr");
  assert.deepEqual(local.TRUST_PROXY_CIDRS, []);
  assert.ok(local.AUTH_ALLOWED_ORIGINS.includes("http://127.0.0.1:3001"));
});

test("socket debe elegirse explícitamente; permite producción sin CIDR y rechaza configuración ambigua", () => {
  const socket = { ...good, TRUST_PROXY_MODE: "socket" }; delete socket.TRUST_PROXY_CIDRS;
  assert.deepEqual(envSchema.parse(socket).TRUST_PROXY_CIDRS, []);
  assert.equal(envSchema.safeParse({ ...socket, TRUST_PROXY_CIDRS: "" }).success, true);
  assert.equal(envSchema.safeParse({ ...socket, TRUST_PROXY_CIDRS: good.TRUST_PROXY_CIDRS }).success, false);
  assert.equal(envSchema.safeParse({ ...good, TRUST_PROXY_MODE: "cidr" }).success, true);
  for (const mode of ["", "true", "1", "SOCKET", "auto"]) {
    assert.equal(envSchema.safeParse({ ...socket, TRUST_PROXY_MODE: mode }).success, false);
  }
  for (const key of ["DATABASE_URL", "JWT_SECRET", "AUTH_ALLOWED_ORIGINS"]) {
    const input = { ...socket }; delete input[key];
    assert.equal(envSchema.safeParse(input).success, false);
  }
  for (const change of [{ DATABASE_URL: "postgresql://localhost/demo?sslmode=require" },
    { DATABASE_URL: "postgresql://db.example.invalid/demo?sslmode=disable" },
    { AUTH_ALLOWED_ORIGINS: "http://barberos.example" }, { TRUST_PROXY_CIDRS: "true" }]) {
    assert.equal(envSchema.safeParse({ ...socket, ...change }).success, false);
  }
});

for (const key of ["DATABASE_URL", "JWT_SECRET", "AUTH_ALLOWED_ORIGINS", "TRUST_PROXY_CIDRS"]) {
  test(`producción exige ${key} con error claro y sin secretos`, () => {
    const input = { ...good }; delete input[key];
    const parsed = envSchema.safeParse(input);
    assert.equal(parsed.success, false);
    const message = errorConfiguracion(parsed.error);
    assert.ok(message.includes(key));
    assert.ok(!message.includes(secret));
    assert.ok(!message.includes(good.DATABASE_URL));
  });
}

for (const [key, value] of [
  ["DATABASE_URL", "https://db.example.invalid/demo"],
  ["DATABASE_URL", "postgresql://db.example.invalid/demo"],
  ["DATABASE_URL", "postgresql://localhost/demo?sslmode=require"],
  ["DATABASE_URL", "postgresql://db.example.invalid/demo?sslmode=disable"],
  ["JWT_SECRET", "valor-inseguro"],
  ["AUTH_ALLOWED_ORIGINS", "http://barberos.example"],
  ["AUTH_ALLOWED_ORIGINS", "https://barberos.example/path"],
  ["AUTH_ALLOWED_ORIGINS", "https://barberos.example/"],
  ["AUTH_ALLOWED_ORIGINS", "*"],
  ...["true", "*", "1", "0.0.0.0/0", "::/0", "10.0.0.0/7", "10.1.0.0/33", "127.0.0.1/32/1", "loopback", "10.0.0.0/24,"].map((v) => ["TRUST_PROXY_CIDRS", v]),
]) {
  test(`rechaza ${key} insegura: ${value}`, () => {
    assert.equal(envSchema.safeParse({ ...good, [key]: value }).success, false);
  });
}

test("CLI usa directa; runtime conserva pooled; sin migraciones ni conexión", () => {
  const direct = "postgresql://mock@ep.example.invalid/demo?sslmode=require";
  const pooled = "postgresql://mock@ep-pooler.example.invalid/demo?sslmode=require";
  assert.equal(urlMigraciones({ NODE_ENV: "production", DIRECT_DATABASE_URL: direct, DATABASE_URL: pooled }), direct);
  assert.equal(envSchema.parse({ ...good, DATABASE_URL: pooled }).DATABASE_URL, pooled);
  assert.throws(() => urlMigraciones({ NODE_ENV: "production", DATABASE_URL: pooled }), /DIRECT_DATABASE_URL.*obligatoria/);
  assert.throws(() => urlMigraciones({ NODE_ENV: "production", DIRECT_DATABASE_URL: pooled }), /directa/);
  assert.throws(() => urlMigraciones({ NODE_ENV: "production", DIRECT_DATABASE_URL: "postgresql://db.example.invalid/demo" }), /TLS/);
  assert.equal(urlMigraciones({ DATABASE_URL: "postgresql://localhost/demo" }), "postgresql://localhost/demo");
  assert.equal(urlMigraciones({}), undefined);
  assert.throws(() => urlMigraciones({ DIRECT_DATABASE_URL: "" }), /inválida/);
});

test("inicio en producción falla antes de construir Prisma, sin filtrar valores", () => {
  // Evitar dotenv real y cualquier import de la app. Solo ejecutar validación del entorno.
  const code = `require.cache[require.resolve('dotenv/config')]={exports:{}};require('./src/config/env.ts');`;
  for (const missing of ["DATABASE_URL", "JWT_SECRET", "AUTH_ALLOWED_ORIGINS", "TRUST_PROXY_CIDRS"]) {
    const input = { ...process.env, ...good }; delete input[missing];
    const run = spawnSync(process.execPath, ["--import", "tsx", "-e", code], {
      cwd: require("node:path").resolve(__dirname, ".."), env: input, encoding: "utf8", timeout: 10000,
    });
    assert.equal(run.status, 1);
    assert.ok(run.stderr.includes(missing));
    assert.ok(!run.stderr.includes(secret));
    assert.ok(!run.stderr.includes(good.DATABASE_URL));
  }
});

test("validación de arranque socket en producción no requiere CIDR ni importa Prisma", () => {
  const code = `require.cache[require.resolve('dotenv/config')]={exports:{}};
    const {env}=require('./src/config/env.ts');
    if(env.TRUST_PROXY_MODE!=='socket'||env.TRUST_PROXY_CIDRS.length) process.exit(2);
    if(Object.keys(require.cache).some(k=>k.endsWith('connection.ts'))) process.exit(3);`;
  const input = { ...process.env, ...good, TRUST_PROXY_MODE: "socket" }; delete input.TRUST_PROXY_CIDRS;
  const run = spawnSync(process.execPath, ["--import", "tsx", "-e", code], {
    cwd: require("node:path").resolve(__dirname, ".."), env: input, encoding: "utf8", timeout: 10000,
  });
  assert.equal(run.status, 0);
  assert.equal(run.stderr, "");
});

async function serve(t, app) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
  return "http://127.0.0.1:" + server.address().port;
}

test("cadena de proxies confiables: ignora prefijos falsificados y se detiene en IP no confiable", async (t) => {
  const trust = crearConfianzaProxy(["127.0.0.1/32", "10.1.2.0/24", "192.0.2.9/32", "2001:db8:1::/48"]);
  assert.equal(trust("::ffff:127.0.0.1"), true);
  assert.equal(trust("2001:db8:1::2"), true);
  assert.equal(trust("2001:db8:2::2"), false);
  assert.equal(trust("invalid"), false);
  const app = express(); app.set("trust proxy", trust);
  app.get("/", (req, res) => res.json({ ip: req.ip }));
  const base = await serve(t, app);
  for (const [chain, expected] of [
    ["198.51.100.1, 10.1.2.3", "198.51.100.1"],
    ["203.0.113.77, 198.51.100.1, 10.1.2.3", "198.51.100.1"],
    ["198.51.100.1, 192.0.2.9, 10.1.2.3", "198.51.100.1"],
    ["198.51.100.1, 203.0.113.5, 10.1.2.3", "203.0.113.5"],
  ]) {
    const r = await fetch(base, { headers: { "X-Forwarded-For": chain, "X-Real-IP": "203.0.113.88" } });
    assert.equal((await r.json()).ip, expected);
  }
  app.set("trust proxy", crearConfianzaProxy(["10.1.2.0/24"]));
  assert.equal((await (await fetch(base, { headers: { "X-Forwarded-For": "198.51.100.1" } })).json()).ip, "127.0.0.1");
});

test("rate limits reales de login y reservas separan clientes detrás de proxies", async (t) => {
  const { limiteLoginIp } = require("../src/shared/middleware/loginRateLimit.middleware.ts");
  const { limiteReservasPublicas } = require("../src/shared/middleware/appointmentRateLimit.middleware.ts");
  const app = express();
  app.set("trust proxy", crearConfianzaProxy(["127.0.0.1/32", "10.1.2.0/24"]));
  app.post("/login", limiteLoginIp, (_req, res) => res.status(401).end());
  // Solo middleware: ninguna ruta de reservas ni operación de base.
  app.post("/reservas", limiteReservasPublicas, (_req, res) => res.status(204).end());
  const base = await serve(t, app);
  for (const [path, count, status] of [["/login", 100, 401], ["/reservas", 60, 204]]) {
    for (let i = 0; i < count; i++) {
      const r = await fetch(base + path, { method: "POST", headers: { "X-Forwarded-For": "198.51.100.22, 10.1.2.3" } });
      assert.equal(r.status, status); await r.text();
    }
    // Un prefijo falso no evita el límite del mismo cliente real.
    const limited = await fetch(base + path, { method: "POST", headers: { "X-Forwarded-For": "203.0.113.99, 198.51.100.22, 10.1.2.3" } });
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get("retry-after"));
    const other = await fetch(base + path, { method: "POST", headers: { "X-Forwarded-For": "198.51.100.23, 10.1.2.3" } });
    assert.equal(other.status, status);
  }
});

test("cookie de producción y CSRF a través de un proxy HTTP simulado, con Prisma en memoria", async (t) => {
  const { app, writes } = require("./helpers/auth-memory.cjs").crearAppMemoria({
    proxyMode: "cidr", proxyCidrs: ["127.0.0.1/32", "10.1.2.0/24"],
  });
  assert.equal(typeof app.get("trust proxy"), "function");
  const backend = await serve(t, app);
  const http = require("node:http");
  // Simula la capa Next/ingreso: preserva cabeceras de aplicación, añade los saltos conocidos.
  // No se usa para afirmar que la infraestructura cloud tenga esta misma topología.
  const proxy = http.createServer((req, res) => {
    const upstream = http.request(backend + req.url, { method: req.method, headers: {
      ...req.headers, "x-forwarded-for": "198.51.100.41, 10.1.2.3", "x-forwarded-proto": "https",
    } }, (response) => { res.writeHead(response.statusCode, response.headers); response.pipe(res); });
    upstream.on("error", () => { res.writeHead(502); res.end(); });
    req.pipe(upstream);
  });
  proxy.listen(0, "127.0.0.1");
  await new Promise((resolve) => proxy.once("listening", resolve));
  t.after(() => new Promise((resolve) => { proxy.closeAllConnections(); proxy.close(resolve); }));
  const base = `http://127.0.0.1:${proxy.address().port}/api/auth`;
  const headers = { Origin: "https://barberos.example", "X-BarberOS-CSRF": "1", "Content-Type": "application/json" };
  const registration = { name: "Proxy", surname: "Mock", email: "proxy@example.invalid", password: randomBytes(24).toString("base64url") };
  const created = await fetch(base + "/register", { method: "POST", headers, body: JSON.stringify(registration) });
  assert.equal(created.status, 201);
  const setCookie = created.headers.get("set-cookie");
  assert.match(setCookie, /^__Host-barberos-session=/);
  for (const pattern of [/HttpOnly/, /Secure/, /SameSite=Lax/, /Path=\//]) assert.match(setCookie, pattern);
  assert.ok(!setCookie.includes("Domain="));
  const body = await created.json();
  assert.ok(!("accessToken" in body.datos));
  const cookie = setCookie.split(";")[0];
  assert.equal((await fetch(base + "/me", { headers: { Cookie: cookie } })).status, 200);
  for (const override of [{ Origin: "https://evil.invalid" }, { "X-BarberOS-CSRF": "" }, { Origin: "" }]) {
    const response = await fetch(base + "/logout", { method: "POST", headers: { ...headers, Cookie: cookie,
      "X-Forwarded-Host": "barberos.example", ...override } });
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("set-cookie"), null);
  }
  const logout = await fetch(base + "/logout", { method: "POST", headers: { ...headers, Cookie: cookie } });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get("set-cookie"), /^__Host-barberos-session=;/);
  assert.match(logout.headers.get("set-cookie"), /Secure/);
  assert.equal(writes.length, 1); // Solo en el array del mock.
});
