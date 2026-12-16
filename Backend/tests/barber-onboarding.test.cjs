const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");
const { crearAppMemoria } = require("./helpers/auth-memory.cjs");

test("Alta administrativa completa por HTTP con Prisma simulado y sin PostgreSQL", async (t) => {
  const { app, roles, users, settings, Prisma } = crearAppMemoria();
  const { prisma: db } = require("../src/shared/db/connection.ts");
  const { hashPassword } = require("../src/modules/auth/passwords.ts");
  const { fechaLocal, sumarDias, diaSemana } = require("../src/shared/utils/dates.ts");
  const profiles = [], assignments = [], intervals = [], appointmentQueries = [];
  const service = { id: randomUUID(), name: "Corte de prueba", active: true, price: new Prisma.Decimal(10000), durationMin: 30 };
  const role = (name) => roles.find((r) => r.name === name);
  const select = (row, fields) => row == null ? null : !fields ? { ...row } : Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, value === true ? row[key] : select(row[key], value.select)]));
  const hydrateUser = (u) => u && { ...u, barberProfile: profiles.find((p) => p.userId === u.id) ?? null };
  const hydrateProfile = (p) => p && { ...p, user: hydrateUser(users.find((u) => u.id === p.userId)) };
  const profile = (where) => profiles.find((p) => where.id ? p.id === where.id : p.userId === where.userId);
  const matches = (row, where) => Object.entries(where).every(([key, value]) => row[key] === value);
  const originalCreate = db.user.create;
  db.user.create = async (args) => ({ ...await originalCreate(args), barberProfile: null });
  db.user.findMany = async ({ select: fields }) => users.filter((u) => u.enabled).map((u) => select(hydrateUser(u), fields));
  db.user.count = async () => users.filter((u) => u.enabled).length;
  db.role.findMany = async () => roles;
  db.$transaction = async (work) => Array.isArray(work) ? Promise.all(work) : work(db);
  db.$queryRaw = async () => []; // Bloqueos SQL simulados; no existe conexión real.
  db.barberProfile = {
    create: async ({ data, select: fields }) => {
      if (profiles.some((p) => p.userId === data.userId)) throw new Prisma.PrismaClientKnownRequestError("duplicate", { code: "P2002", clientVersion: "mock" });
      const p = { id: randomUUID(), active: true, scheduleVersion: 0, ...data };
      profiles.push(p); return select(p, fields);
    },
    findUnique: async ({ where, select: fields }) => select(hydrateProfile(profile(where)), fields),
    findFirst: async ({ where, select: fields }) => {
      const p = profile(where);
      return p?.active && hydrateProfile(p).user.enabled ? select(hydrateProfile(p), fields) : null;
    },
    findMany: async ({ where }) => profiles.filter((p) => p.active && (!where.id || where.id === p.id)).map(hydrateProfile),
    update: async ({ where, data }) => {
      const p = profile(where); p.scheduleVersion += data.scheduleVersion.increment; return p;
    },
  };
  db.service = {
    count: async ({ where }) => where.id.in.filter((id) => id === service.id).length,
    findMany: async ({ where }) => where.id.in.includes(service.id) ? [service] : [],
  };
  db.barberService = {
    updateMany: async ({ where }) => assignments.filter((a) => a.barberId === where.barberId).forEach((a) => { a.active = false; }),
    upsert: async ({ create }) => {
      const existing = assignments.find((a) => a.barberId === create.barberId && a.serviceId === create.serviceId);
      if (existing) existing.active = true; else assignments.push({ ...create, active: true });
    },
    count: async ({ where }) => assignments.filter((a) => a.active && a.barberId === where.barberId && where.serviceId.in.includes(a.serviceId)).length,
    findMany: async ({ where }) => assignments.filter((a) => a.active && a.barberId === where.barberId).map(() => ({ service })),
  };
  db.weeklyWorkInterval = {
    findMany: async ({ where }) => intervals.filter((i) => matches(i, where)),
    updateMany: async ({ where }) => intervals.filter((i) => matches(i, where)).forEach((i) => { i.active = false; }),
    upsert: async ({ create }) => {
      const existing = intervals.find((i) => matches(i, create));
      if (existing) existing.active = true; else intervals.push({ ...create, active: true });
    },
  };
  db.scheduleBlock = { findMany: async () => [] };
  db.appointment = {
    findMany: async ({ where }) => { appointmentQueries.push(where); return []; }, count: async () => 0,
  };
  const password = randomBytes(24).toString("base64url");
  const admin = { id: randomUUID(), name: "Admin", surname: "Mock", email: "admin@example.invalid", enabled: true,
    role: role("ADMIN"), roleId: role("ADMIN").id, passwordHash: await hashPassword(password) };
  users.push(admin);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const http = (path, { method = "GET", cookie, body, csrf = true } = {}) => fetch(base + path, {
    method, headers: { Origin: settings.AUTH_ALLOWED_ORIGINS[0], "Content-Type": "application/json",
      ...(csrf ? { "X-BarberOS-CSRF": "1" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const login = async (email) => {
    const response = await http("/auth/login", { method: "POST", body: { email, password } });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  };
  const adminCookie = await login(admin.email);
  let barber, barberProfile, client, clientCookie, barberCookie;
  await t.test("roles reales solo ADMIN; alta BARBER sin devolver credenciales", async () => {
    assert.equal((await http("/users/roles")).status, 401);
    const catalog = await http("/users/roles", { cookie: adminCookie });
    assert.equal(catalog.status, 200);
    assert.equal((await catalog.json()).datos.find((r) => r.name === "BARBER").id, role("BARBER").id);
    const body = { name: "Nuevo", surname: "Profesional", email: "barber@example.invalid", password, roleId: role("BARBER").id };
    assert.equal((await http("/users", { method: "POST", cookie: adminCookie, body, csrf: false })).status, 403);
    const response = await http("/users", { method: "POST", cookie: adminCookie, body });
    assert.equal(response.status, 201);
    barber = (await response.json()).datos;
    assert.equal(barber.role.name, "BARBER"); assert.equal(barber.barberProfile, null);
    assert.ok(!Object.hasOwn(barber, "passwordHash") && !Object.hasOwn(barber, "password"));
    assert.equal((await http("/users", { method: "POST", cookie: adminCookie, body })).status, 409);
    const weak = await http("/users", { method: "POST", cookie: adminCookie, body: { ...body, password: "short", email: "weak@example.invalid" } });
    assert.equal(weak.status, 400);
    const result = await http("/auth/register", { method: "POST", body: { name: "Cliente", surname: "Mock", email: "client@example.invalid", password } });
    assert.equal(result.status, 201); client = (await result.json()).datos.usuario;
    assert.equal(client.role.name, "CLIENT"); clientCookie = await login(client.email);
    barberCookie = await login(barber.email);
    for (const cookie of [clientCookie, barberCookie]) {
      assert.equal((await http("/users/roles", { cookie })).status, 403);
      assert.equal((await http("/users", { method: "POST", cookie, body })).status, 403);
    }
  });
  await t.test("vinculación única; CLIENT rechazado; consulta administrativa informa asociación", async () => {
    const body = { userId: barber.id, displayName: "Barbero mock" };
    const bad = await http("/barbers", { method: "POST", cookie: adminCookie, body: { ...body, userId: client.id } });
    assert.equal(bad.status, 409); assert.equal((await bad.json()).error.codigo, "CUENTA_NO_ELEGIBLE");
    const response = await http("/barbers", { method: "POST", cookie: adminCookie, body });
    assert.equal(response.status, 201); barberProfile = (await response.json()).datos;
    assert.equal(barberProfile.userId, barber.id);
    assert.equal((await http("/barbers", { method: "POST", cookie: adminCookie, body })).status, 409);
    const result = await http("/users", { cookie: adminCookie });
    assert.equal((await result.json()).datos.find((u) => u.id === barber.id).barberProfile.id, barberProfile.id);
  });
  await t.test("servicios y semana generan disponibilidad pública; versiones y validaciones se mantienen", async () => {
    const date = sumarDias(fechaLocal(new Date()), 1);
    const path = `/appointments/availability?date=${date}&serviceIds=${service.id}&barberId=${barberProfile.id}`;
    assert.equal((await http(path)).status, 404);
    const services = `/barbers/${barberProfile.id}/services`;
    for (const cookie of [barberCookie, clientCookie]) {
      assert.equal((await http(services, { method: "PUT", cookie, body: { serviceIds: [service.id] } })).status, 403);
    }
    assert.equal((await http(services, { method: "PUT", cookie: adminCookie, body: { serviceIds: [service.id] } })).status, 200);
    assert.equal((await (await http(path)).json()).datos.slots.length, 0);
    const schedule = `/barbers/${barberProfile.id}/schedule`;
    const agenda = (await (await http(schedule, { cookie: adminCookie })).json()).datos;
    const body = { version: agenda.version, intervals: [{ weekday: diaSemana(date), start: "09:00", end: "13:00" }, { weekday: diaSemana(date), start: "16:00", end: "21:00" }] };
    assert.equal((await http(schedule, { method: "PUT", cookie: barberCookie, body })).status, 403);
    assert.equal((await http(schedule, { method: "PUT", cookie: adminCookie, body: { ...body, intervals: [{ weekday: 1, start: "9:00", end: "13:00" }] } })).status, 400);
    assert.equal((await http(schedule, { method: "PUT", cookie: adminCookie, body })).status, 200);
    assert.equal((await http(schedule, { method: "PUT", cookie: adminCookie, body })).status, 409);
    const availability = (await (await http(path)).json()).datos;
    assert.equal(availability.timeZone, "America/Argentina/Buenos_Aires");
    assert.ok(availability.slots.length > 0 && availability.slots.every((s) => s.barberId === barberProfile.id));
  });
  await t.test("BARBER consulta exclusivamente su agenda y no administra horarios ni perfiles", async () => {
    appointmentQueries.length = 0;
    assert.equal((await http("/appointments/me", { cookie: barberCookie })).status, 200);
    assert.equal(appointmentQueries[0].barberId, barberProfile.id);
    assert.equal((await http(`/appointments/me?barberId=${randomUUID()}`, { cookie: barberCookie })).status, 400);
    assert.equal((await http("/appointments/me", { cookie: clientCookie })).status, 403);
    assert.equal((await http("/barbers/admin", { cookie: barberCookie })).status, 403);
    assert.equal((await http(`/barbers/${barberProfile.id}/schedule`, { cookie: barberCookie })).status, 403);
    const own = await http("/barbers/me/schedule", { cookie: barberCookie });
    assert.equal(own.status, 200); assert.equal((await own.json()).datos.barberId, barberProfile.id);
  });
});
