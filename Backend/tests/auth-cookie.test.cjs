const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");
const argon2 = require("argon2");
const bcrypt = require("bcryptjs");

const { settings, users, writes, roles, app, COOKIE_SESION } = require("./helpers/auth-memory.cjs").crearAppMemoria();
const { hashPassword, verifyPassword } = require("../src/modules/auth/passwords.ts");
const origin = settings.AUTH_ALLOWED_ORIGINS[0];
const headers = { Origin: origin, "X-BarberOS-CSRF": "1", "Content-Type": "application/json" };
const secret = () => randomBytes(24).toString("base64url");

test("autenticación HTTP, cookies, roles y CSRF sin PostgreSQL", async (t) => {
  const password = secret();
  for (const role of roles.slice(0, 2)) users.push({ id: randomUUID(), name: role.name, surname: "Mock",
    email: `${role.name.toLowerCase()}@example.invalid`, phone: null, enabled: true, roleId: role.id, role,
    passwordHash: role.name === "BARBER" ? await argon2.hash(password, { type: argon2.argon2id }) : await hashPassword(password) });
  const beforeHashes = users.map((u) => u.passwordHash);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function http(path, { method = "GET", cookie, body, extra = {}, omit = [] } = {}) {
    const h = { ...headers, ...(cookie ? { Cookie: cookie } : {}), ...extra };
    for (const key of omit) delete h[key];
    return fetch(base + path, { method, headers: h, ...(body ? { body: JSON.stringify(body) } : {}) });
  }
  function cookieFrom(response) { return response.headers.get("set-cookie").split(";")[0]; }
  let adminCookie, barberCookie, clientCookie;

  await t.test("ADMIN Bcrypt y BARBER Argon2id: JWT solo en cookie protegida", async () => {
    for (const user of users) {
      const response = await http("/auth/login", { method: "POST", body: { email: user.email, password } });
      assert.equal(response.status, 200);
      const setCookie = response.headers.get("set-cookie");
      assert.match(setCookie, /^__Host-barberos-session=/);
      for (const pattern of [/HttpOnly/i, /Secure/i, /SameSite=Lax/i, /Path=\//, /Max-Age=900/]) assert.match(setCookie, pattern);
      assert.ok(!/Domain=/i.test(setCookie));
      assert.equal(response.headers.get("cache-control"), "no-store");
      const body = await response.json();
      assert.deepEqual(Object.keys(body.datos).sort(), ["expiresIn", "usuario"]);
      assert.ok(!JSON.stringify(body).includes(user.passwordHash));
      const cookie = cookieFrom(response);
      const me = await http("/auth/me", { cookie });
      assert.equal(me.status, 200);
      const data = await me.json();
      assert.equal(data.datos.role.name, user.role.name);
      assert.ok(data.expiresAt > Date.now() && data.expiresAt <= Date.now() + 900000);
      if (user.role.name === "ADMIN") adminCookie = cookie; else barberCookie = cookie;
    }
    assert.deepEqual(users.map((u) => u.passwordHash), beforeHashes);
    assert.equal(writes.length, 0);
  });

  const registration = { name: "Cliente", surname: "Mock", email: "cliente@example.invalid", password: secret() };
  await t.test("registro CLIENT impuesto por servidor y login CLIENT", async () => {
    const response = await http("/auth/register", { method: "POST", body: registration });
    assert.equal(response.status, 201);
    const result = await response.json();
    assert.equal(result.datos.usuario.role.name, "CLIENT");
    assert.deepEqual(Object.keys(result.datos).sort(), ["expiresIn", "usuario"]);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].roleId, roles[2].id);
    assert.match(writes[0].passwordHash, /^\$2[aby]\$12\$/);
    assert.ok(await bcrypt.compare(registration.password, writes[0].passwordHash));
    assert.ok(!JSON.stringify(result).includes(registration.password));
    clientCookie = cookieFrom(response);
    const login = await http("/auth/login", { method: "POST", body: { email: registration.email, password: registration.password } });
    assert.equal(login.status, 200);
    assert.equal((await (await http("/auth/me", { cookie: clientCookie })).json()).datos.role.name, "CLIENT");
  });

  await t.test("no permite elevar rol, email duplicado ni contraseñas truncadas", async () => {
    for (const payload of [{ ...registration, roleId: roles[0].id }, { ...registration, role: "ADMIN" },
      { ...registration, password: "é".repeat(37) }]) {
      assert.equal((await http("/auth/register", { method: "POST", body: payload })).status, 400);
    }
    const duplicate = await http("/auth/register", { method: "POST", body: registration });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.headers.get("set-cookie"), null);
    assert.equal(writes.length, 1);
  });

  await t.test("401 sin cookie, Bearer retirado, cookie inválida/duplicada y JWT vencido", async () => {
    const expired = jwt.sign({}, Buffer.from(settings.JWT_SECRET, "base64"), {
      algorithm: "HS256", subject: users[0].id, issuer: settings.JWT_ISSUER, audience: settings.JWT_AUDIENCE, expiresIn: -1 });
    for (const cookie of [undefined, `${COOKIE_SESION}=invalid`, `${adminCookie}; ${adminCookie}`, `${COOKIE_SESION}=${expired}`]) {
      assert.equal((await http("/auth/me", { cookie })).status, 401);
    }
    assert.equal((await http("/auth/me", { extra: { Authorization: "Bearer " + adminCookie.split("=")[1] } })).status, 401);
  });

  await t.test("ADMIN conserva permisos; BARBER y CLIENT reciben 403 en administración", async () => {
    assert.equal((await http("/users")).status, 401);
    for (const cookie of [barberCookie, clientCookie]) {
      assert.equal((await http("/users", { cookie })).status, 403);
      assert.equal((await http("/services?estado=inactivos", { cookie })).status, 403);
    }
    const adminBody = { name: "Barbero nuevo", surname: "Mock", email: "nuevo@example.invalid", password: secret(), roleId: roles[1].id };
    const created = await http("/users", { method: "POST", cookie: adminCookie, body: adminBody });
    assert.equal(created.status, 201);
    assert.match(writes.at(-1).passwordHash, /^\$2/);
  });

  await t.test("CSRF: rechaza Origin ausente/null/ajeno/sufijo y cabecera ausente", async () => {
    const count = writes.length;
    for (const variant of [ { omit: ["Origin"] }, { extra: { Origin: "null" } },
      { extra: { Origin: "https://evil.invalid" } }, { extra: { Origin: origin + ".evil.invalid" } },
      { omit: ["X-BarberOS-CSRF"] }, { extra: { "X-BarberOS-CSRF": "0" } } ]) {
      for (const path of ["/auth/login", "/auth/register", "/auth/logout", "/users"]) {
        const response = await http(path, { method: "POST", cookie: adminCookie, body: registration, ...variant });
        assert.equal(response.status, 403);
        assert.equal(response.headers.get("set-cookie"), null);
      }
    }
    assert.equal(writes.length, count);
  });

  await t.test("credenciales erróneas, cuenta deshabilitada y rol no permitido", async () => {
    assert.equal((await http("/auth/login", { method: "POST", body: { email: users[0].email, password: secret() } })).status, 401);
    users[0].enabled = false;
    assert.equal((await http("/auth/me", { cookie: adminCookie })).status, 401);
    assert.equal((await http("/auth/login", { method: "POST", body: { email: users[0].email, password } })).status, 401);
    users[0].enabled = true;
  });

  await t.test("logout elimina la cookie con iguales atributos; sesión del navegador finaliza", async () => {
    const response = await http("/auth/logout", { method: "POST", cookie: clientCookie });
    assert.equal(response.status, 204);
    assert.equal(await response.text(), "");
    const cleared = response.headers.get("set-cookie");
    assert.match(cleared, /^__Host-barberos-session=;/);
    assert.match(cleared, /Expires=Thu, 01 Jan 1970/);
    for (const pattern of [/HttpOnly/i, /Secure/i, /SameSite=Lax/i, /Path=\//]) assert.match(cleared, pattern);
    assert.equal((await http("/auth/me", { cookie: cleared.split(";")[0] })).status, 401);
    assert.equal((await http("/auth/logout", { method: "POST" })).status, 204);
  });
});

test("Bcrypt respeta 72 bytes; Argon2id antiguo admite contraseñas largas sin rehash", async () => {
  const long = "é".repeat(60);
  const oldHash = await argon2.hash(long, { type: argon2.argon2id });
  assert.ok(await verifyPassword(oldHash, long));
  assert.equal(await verifyPassword(oldHash, long + "x"), false);
  assert.equal(await verifyPassword("hash-corrupto", secret()), false);
  const limit = "é".repeat(36);
  const newHash = await hashPassword(limit);
  assert.ok(await verifyPassword(newHash, limit));
  assert.equal(await verifyPassword(newHash, limit + "x"), false);
  assert.throws(() => hashPassword(limit + "x"));
});
