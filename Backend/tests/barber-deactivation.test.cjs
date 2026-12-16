const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { crearAppMemoria } = require("./helpers/auth-memory.cjs");

test("Baja lógica por HTTP real, catálogo, disponibilidad, historial y permisos sin PostgreSQL", async t => {
  const { app, users, roles, settings, Prisma, COOKIE_SESION, writes } = crearAppMemoria();
  const { prisma: db } = require("../src/shared/db/connection.ts");
  const { generarToken } = require("../src/modules/auth/auth.tokens.ts");
  const { fechaLocal, sumarDias } = require("../src/shared/utils/dates.ts");
  const cuentas = roles.map(role => ({ id: randomUUID(), name: "MOCK", surname: "Mock", enabled: true, role, roleId: role.id }));
  users.push(...cuentas);
  const owner = cuentas.find(u => u.role.name === "BARBER");
  const perfil = { id: randomUUID(), userId: owner.id, displayName: "Profesional MOCK", active: true, scheduleVersion: 0 };
  const service = { id: randomUUID(), name: "Corte MOCK", durationMin: 30, price: new Prisma.Decimal(10000) };
  const historial = { id: randomUUID(), barberId: perfil.id, clientName: "MOCK", clientPhone: "00000000", startsAt: new Date(Date.now() - 86400000), endsAt: new Date(Date.now() - 84600000), totalPrice: service.price, totalDurationMin: 30, status: "COMPLETED", services: [], barber: { ...perfil } };
  const relaciones = [{ barberId: perfil.id, serviceId: service.id }];
  const snapshot = JSON.stringify({ users, historial, relaciones });
  let pendientes = false, updates = 0;
  const coincide = where => (!where.id || where.id === perfil.id) && (where.active === undefined || perfil.active === where.active);
  db.$transaction = work => Array.isArray(work) ? Promise.all(work) : work(db);
  db.$queryRaw = async () => [];
  db.barberProfile = {
    findUnique: async () => ({ ...perfil, user: owner }),
    findFirst: async ({ where }) => coincide(where) ? { ...perfil, user: owner } : null,
    findMany: async ({ where }) => coincide(where) ? [{ ...perfil }] : [],
    count: async ({ where }) => coincide(where) ? 1 : 0,
    update: async ({ where, data }) => { assert.equal(where.id, perfil.id); assert.deepEqual(Object.keys(data), ["active"]); updates++; Object.assign(perfil, data); return { ...perfil }; },
    delete: async () => assert.fail("Nunca borrar un perfil físicamente"),
  };
  db.appointment = {
    count: async ({ where }) => { assert.equal(where.barberId, perfil.id); assert.equal(where.status, "RESERVED"); assert.ok(where.endsAt.gt instanceof Date); return pendientes ? 1 : 0; },
    findUnique: async () => historial,
    findMany: async () => [],
    deleteMany: async () => assert.fail("Nunca borrar reservas"),
  };
  db.service = { findMany: async () => [service] };
  db.barberService = { count: async () => relaciones.length };
  db.weeklyWorkInterval = { findMany: async () => [{ startMinute: 540, endMinute: 780 }] };
  db.scheduleBlock = { findMany: async () => [] };
  const server = app.listen(0, "127.0.0.1"); await new Promise(r => server.once("listening", r));
  t.after(() => new Promise(r => { server.closeAllConnections(); server.close(r); }));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const http = (path, method = "GET", rol, body) => fetch(base + path, { method, headers: {
    Origin: settings.AUTH_ALLOWED_ORIGINS[0], "X-BarberOS-CSRF": "1", "Content-Type": "application/json",
    ...(rol ? { Cookie: COOKIE_SESION + "=" + generarToken(cuentas.find(u => u.role.name === rol).id) } : {}),
  }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const disponibilidad = `/appointments/availability?date=${sumarDias(fechaLocal(), 1)}&serviceIds=${service.id}&barberId=${perfil.id}`;
  await t.test("BARBER, CLIENT y anónimo no pueden dar de baja", async () => {
    for (const [rol, status] of [[undefined, 401], ["BARBER", 403], ["CLIENT", 403]]) assert.equal((await http(`/barbers/${perfil.id}`, "DELETE", rol)).status, status);
    assert.equal(updates, 0);
  });
  await t.test("Reservas pendientes bloquean con 409 y no hay modificación", async () => {
    pendientes = true;
    const r = await http(`/barbers/${perfil.id}`, "DELETE", "ADMIN");
    assert.equal(r.status, 409); assert.equal((await r.json()).error.codigo, "TURNOS_AFECTADOS");
    assert.equal(updates, 0); assert.equal(perfil.active, true); pendientes = false;
  });
  await t.test("ADMIN desactiva; catálogo y opciones de disponibilidad lo excluyen", async () => {
    assert.equal((await (await http("/barbers")).json()).datos.length, 1);
    assert.ok((await (await http(disponibilidad)).json()).datos.slots.length > 0);
    assert.equal((await http(`/barbers/${perfil.id}`, "DELETE", "ADMIN")).status, 204);
    assert.equal(perfil.active, false);
    assert.equal((await (await http("/barbers")).json()).datos.length, 0);
    assert.equal((await http(disponibilidad)).status, 404);
    assert.equal((await http(`/barbers/${perfil.id}`)).status, 404);
  });
  await t.test("Historial y perfil administrativo permanecen; usuarios y relaciones intactos", async () => {
    assert.equal((await (await http(`/barbers/admin/${perfil.id}`, "GET", "ADMIN")).json()).datos.active, false);
    assert.equal((await (await http(`/appointments/${historial.id}`, "GET", "ADMIN")).json()).datos.status, "COMPLETED");
    assert.equal(JSON.stringify({ users, historial, relaciones }), snapshot); assert.equal(writes.length, 0);
  });
  await t.test("Reactivación existente devuelve perfil a catálogo y disponibilidad", async () => {
    assert.equal((await http(`/barbers/${perfil.id}`, "PATCH", "ADMIN", { active: true })).status, 200);
    assert.equal((await (await http("/barbers")).json()).datos.length, 1);
    assert.ok((await (await http(disponibilidad)).json()).datos.slots.length > 0);
    assert.equal(updates, 2);
  });
});
