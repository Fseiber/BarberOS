const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes, createHash } = require("node:crypto");
const http = require("node:http");
const express = require("express");
const { normalizarIp, claveIpLimitador } = require("../src/shared/middleware/rateLimitKey.ts");

const request = (address, ip, trust = false) => ({
  socket: { remoteAddress: address }, ip, app: { get: () => trust },
  headers: { "x-forwarded-for": "203.0.113.99", "x-real-ip": "203.0.113.98", forwarded: "for=203.0.113.97" },
});

test("IP canónica: IPv4, IPv6, scope y todas las representaciones IPv4-mapped", () => {
  for (const value of ["192.0.2.1", "::ffff:192.0.2.1", "::FFFF:c000:201", "0:0:0:0:0:ffff:c000:0201"]) {
    assert.equal(normalizarIp(value), "192.0.2.1");
    assert.equal(claveIpLimitador(request(value, "198.51.100.8")), "192.0.2.1");
  }
  assert.equal(normalizarIp("2001:0DB8:0001:0000:0000:0000:0000:0001"), "2001:db8:1::1");
  assert.equal(normalizarIp("fe80::1%eth0"), "fe80::1");
  assert.equal(claveIpLimitador(request("2001:db8:1::1")), claveIpLimitador(request("2001:0db8:0001::2")));
  assert.notEqual(claveIpLimitador(request("2001:db8:1::1")), claveIpLimitador(request("2001:db8:2::1")));
});

test("IP ausente o inválida comparte cuota conservadora y jamás cae en cabeceras", () => {
  const missing = claveIpLimitador(request(undefined, "203.0.113.2"));
  for (const value of [undefined, "", "invalid", "192.0.2.1:4000", "[2001:db8::1]", "192.0.002.1"]) {
    assert.equal(normalizarIp(value), undefined);
    assert.equal(claveIpLimitador(request(value, "198.51.100.1")), missing);
  }
  assert.notEqual(missing, claveIpLimitador(request("127.0.0.1")));
  assert.equal(claveIpLimitador(request("192.0.2.1", "198.51.100.1", () => true)), "198.51.100.1");
});

async function serve(t, app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
  return "http://127.0.0.1:" + server.address().port;
}

function spoofed(i) {
  return { "X-Forwarded-For": `203.0.113.${i % 240 + 1}, 198.51.100.1`,
    "X-Real-IP": `198.51.100.${i % 240 + 1}`, Forwarded: `for="[2001:db8::${i + 1}]"`,
    "X-Forwarded-Proto": "https", "X-Forwarded-Host": "evil.invalid" };
}

test("cuotas reales socket: cabeceras rotadas no evaden 429 ni generan avisos de validación", async (t) => {
  const { limiteLoginIp, limiteRegistroIp } = require("../src/shared/middleware/loginRateLimit.middleware.ts");
  const { limiteDisponibilidad, limiteReservasPublicas, limiteAccesoPrivado, limiteRecuperacion } =
    require("../src/shared/middleware/appointmentRateLimit.middleware.ts");
  const errors = []; const original = console.error;
  console.error = (error) => errors.push(error?.code ?? "UNEXPECTED");
  t.after(() => { console.error = original; });
  const app = express(); app.set("trust proxy", false);
  const cases = [
    ["/login", limiteLoginIp, 100, 401], ["/register", limiteRegistroIp, 10, 204],
    ["/availability", limiteDisponibilidad, 120, 204], ["/private", limiteAccesoPrivado, 120, 204],
  ];
  for (const [path, limiter, , status] of cases) app.post(path, limiter, (_req, res) => res.status(status).end());
  // Mismo orden de los middleware de reservas, sin invocar controladores ni Prisma.
  app.post("/reservas", limiteReservasPublicas, limiteRecuperacion, (_req, res) => res.status(204).end());
  app.post("/recuperacion", limiteRecuperacion, (_req, res) => res.status(204).end());
  const base = await serve(t, app);
  for (const [path, limiter, count, status] of [...cases, ["/reservas", limiteReservasPublicas, 60, 204]]) {
    for (let i = 0; i < count; i++) {
      const r = await fetch(base + path, { method: "POST", headers: { ...spoofed(i),
        "Idempotency-Key": randomBytes(32).toString("base64url") } });
      assert.equal(r.status, status); await r.text();
    }
    const blocked = await fetch(base + path, { method: "POST", headers: { ...spoofed(200),
      "Idempotency-Key": randomBytes(32).toString("base64url") } });
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get("retry-after"));
    assert.ok(blocked.headers.get("ratelimit"));
    // Segundo navegador simulado, mismo peer: comparte la cuota aunque cambie cabeceras.
    assert.equal((await fetch(base + path, { method: "POST", headers: { ...spoofed(201),
      Cookie: "otro=navegador", "Idempotency-Key": randomBytes(32).toString("base64url") } })).status, 429);
    t.after(() => limiter.resetKey("127.0.0.1"));
  }
  for (const key of [undefined, randomBytes(32).toString("base64url")]) {
    for (let i = 0; i < 10; i++) {
      const r = await fetch(base + "/recuperacion", { method: "POST", headers: {
        ...spoofed(i), ...(key ? { "Idempotency-Key": key } : {}),
      } });
      assert.equal(r.status, 204);
    }
    assert.equal((await fetch(base + "/recuperacion", { method: "POST", headers: {
      ...spoofed(150), ...(key ? { "Idempotency-Key": key } : {}),
    } })).status, 429);
    t.after(() => limiteRecuperacion.resetKey(key
      ? "key:" + createHash("sha256").update(key).digest("hex") : "ip:127.0.0.1"));
  }
  assert.deepEqual(errors, []);
});

test("IP ausente conserva 429 al cambiar req.ip o headers", async (t) => {
  const { rateLimit } = require("express-rate-limit");
  const app = express(); app.set("trust proxy", false);
  // Simular la dirección ausente sin alterar el socket HTTP que transporta la prueba.
  app.post("/", rateLimit({ limit: 2, windowMs: 60000,
    keyGenerator: (req) => claveIpLimitador({ app: req.app, socket: {}, headers: req.headers }),
  }), (_req, res) => res.status(204).end());
  const base = await serve(t, app);
  for (const [i, status] of [[0, 204], [1, 204], [2, 429]]) {
    assert.equal((await fetch(base, { method: "POST", headers: spoofed(i) })).status, status);
  }
});

test("socket en app real con Prisma simulado: cookies, CSRF y sesión mediante proxy HTTP", async (t) => {
  const { app, writes } = require("./helpers/auth-memory.cjs").crearAppMemoria();
  assert.equal(app.get("trust proxy"), false);
  app.get("/__socket_probe", (req, res) => res.json({ socketOnly: req.ip === req.socket.remoteAddress }));
  const backend = await serve(t, app);
  const proxy = (req, res) => {
    const upstream = http.request(backend + req.url, { method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, r.headers); r.pipe(res);
    });
    upstream.on("error", () => { res.writeHead(502); res.end(); }); req.pipe(upstream);
  };
  const base = await serve(t, proxy);
  assert.equal((await (await fetch(base + "/__socket_probe", { headers: spoofed(1) })).json()).socketOnly, true);
  const headers = { Origin: "https://barberos.example", "X-BarberOS-CSRF": "1", "Content-Type": "application/json", ...spoofed(2) };
  const registration = { name: "Proxy", surname: "Mock", email: "socket@example.invalid", password: randomBytes(24).toString("base64url") };
  const registered = await fetch(base + "/api/auth/register", { method: "POST", headers, body: JSON.stringify(registration) });
  assert.equal(registered.status, 201);
  const cookieHeader = registered.headers.get("set-cookie");
  // Evitar que un assert fallido imprima el contenido del JWT.
  assert.ok(cookieHeader.startsWith("__Host-barberos-session="));
  assert.ok(["HttpOnly", "Secure", "SameSite=Lax", "Path=/"].every(s => cookieHeader.includes(s)));
  assert.ok(!cookieHeader.includes("Domain="));
  const body = await registered.json(); assert.equal(body.datos.usuario.role.name, "CLIENT");
  assert.ok(!("accessToken" in body.datos));
  const cookie = cookieHeader.split(";")[0];
  assert.equal((await fetch(base + "/api/auth/me", { headers: { Cookie: cookie, ...spoofed(3) } })).status, 200);
  for (const change of [{ Origin: "https://evil.invalid" }, { Origin: "" }, { "X-BarberOS-CSRF": "" }]) {
    assert.equal((await fetch(base + "/api/auth/logout", { method: "POST", headers: { ...headers, Cookie: cookie, ...change } })).status, 403);
  }
  const logout = await fetch(base + "/api/auth/logout", { method: "POST", headers: { ...headers, Cookie: cookie } });
  assert.equal(logout.status, 204);
  assert.ok(logout.headers.get("set-cookie").startsWith("__Host-barberos-session=;"));
  assert.ok(logout.headers.get("set-cookie").includes("Secure"));
  assert.equal((await fetch(base + "/api/auth/me")).status, 401);
  assert.equal(writes.length, 1); // Array del mock; ninguna conexión de PostgreSQL.
});
