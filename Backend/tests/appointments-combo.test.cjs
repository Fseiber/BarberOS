const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");

// Proceso aislado: estas pruebas jamás usan la conexión local real.
process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/no_database";
process.env.JWT_SECRET = randomBytes(32).toString("base64");
process.env.JWT_ISSUER = "combo-unit-tests";
process.env.JWT_AUDIENCE = "combo-unit-tests";
const { Prisma } = require("../src/generated/prisma/client.ts");
const { prisma } = require("../src/shared/db/connection.ts");
const { validarCombinacionServicios } = require("../src/modules/appointments/appointments.selection.ts");
const { obtenerCotizacion } = require("../src/modules/appointments/appointments.availability.ts");
const { fechaLocal, sumarDias, instanteLocal } = require("../src/shared/utils/dates.ts");
const { generarToken } = require("../src/modules/auth/auth.tokens.ts");
const app = require("../src/app.ts").default;

const catalogo = [
  ["Corte clásico", "10000.00", 30],
  ["Barba", "6000.00", 20],
  ["Perfilado de cejas", "3000.00", 10],
  ["Combo completo", "17000.00", 60],
].map(([name, price, durationMin]) => ({ id: randomUUID(), name, price: new Prisma.Decimal(price), durationMin }));
const componentes = catalogo.slice(0, 3);
const combo = catalogo[3];
const selecciones = Array.from({ length: 7 }, (_, i) =>
  componentes.filter((_, index) => ((i + 1) & (1 << index)) !== 0));

function incompatible(error) {
  return error.codigo === "SERVICIOS_INCOMPATIBLES" && error.estado === 400
    && /Elegí el combo solo o servicios individuales/u.test(error.message);
}

for (const seleccion of [...selecciones, [combo]]) {
  test("Regla permite: " + seleccion.map((s) => s.name).join(" + "), () => {
    assert.doesNotThrow(() => validarCombinacionServicios(seleccion));
  });
}
for (const seleccion of selecciones) {
  test("Regla rechaza combo con: " + seleccion.map((s) => s.name).join(" + "), () => {
    assert.throws(() => validarCombinacionServicios([combo, ...seleccion]), incompatible);
    assert.throws(() => validarCombinacionServicios([...seleccion, combo]), incompatible);
  });
}
test("Normalización y nombres exactos; no depende de IDs ni confunde otros servicios", () => {
  assert.throws(() => validarCombinacionServicios([{ name: "  COMBO   COMPLETO " }, { name: " CORTE CLÁSICO " }]), incompatible);
  assert.doesNotThrow(() => validarCombinacionServicios([{ name: "Combo completo" }, { name: "Tratamiento de barba" }]));
});

function transaccionSimulada() {
  const estado = { creaciones: 0, accesos: 0, bloqueosServicios: 0, turno: null };
  const barberId = randomUUID();
  const userId = randomUUID();
  const tx = {
    $executeRaw: async () => 0,
    $queryRaw: async (consulta) => { if (String(consulta.sql ?? "").includes("FROM services")) estado.bloqueosServicios++; return []; },
    service: { findMany: async ({ where }) => catalogo.filter((s) => where.id.in.includes(s.id)) },
    barberProfile: {
      findMany: async () => [{ id: barberId }],
      findUnique: async () => ({ id: barberId, active: true, user: { id: userId, enabled: true, role: { name: "BARBER" } } }),
      findFirst: async () => ({ id: barberId, displayName: "Perfil de prueba en memoria" }),
    },
    barberService: { count: async ({ where }) => where.serviceId.in.length },
    weeklyWorkInterval: { findMany: async () => [{ startMinute: 540, endMinute: 780 }, { startMinute: 960, endMinute: 1260 }] },
    scheduleBlock: { findMany: async () => [] },
    appointment: {
      findMany: async () => [],
      findUnique: async () => estado.turno,
      create: async ({ data }) => {
        estado.creaciones++;
        estado.turno = { ...data, id: randomUUID(), status: "RESERVED", createdAt: new Date(), cancelledAt: null,
          barber: { id: barberId, userId, displayName: "Perfil de prueba en memoria" }, services: data.services.create };
        return estado.turno;
      },
    },
    appointmentAccessToken: {
      count: async () => estado.accesos,
      create: async () => { estado.accesos++; return {}; },
    },
  };
  return { tx, estado };
}

test("Cotización calcula importes exactos y valida también bajo bloqueo", async () => {
  const { tx, estado } = transaccionSimulada();
  const c = await obtenerCotizacion(tx, [combo.id]);
  assert.equal(c.totalPrice.toFixed(2), "17000.00");
  assert.equal(c.totalDurationMin, 60);
  const individuales = await obtenerCotizacion(tx, componentes.map((s) => s.id));
  assert.equal(individuales.totalPrice.toFixed(2), "19000.00");
  assert.equal(individuales.totalDurationMin, 60);
  await assert.rejects(obtenerCotizacion(tx, [combo.id, componentes[0].id], true), incompatible);
  assert.equal(estado.bloqueosServicios, 1);
  assert.equal(estado.creaciones, 0);
});

test("Servicios inexistentes mantienen su validación", async () => {
  const { tx } = transaccionSimulada();
  await assert.rejects(obtenerCotizacion(tx, [randomUUID()]), (e) => e.codigo === "SERVICIO_NO_DISPONIBLE" && e.estado === 400);
});

function simularMetodo(t, objeto, nombre, reemplazo) {
  const original = objeto[nombre];
  objeto[nombre] = reemplazo;
  assert.equal(objeto[nombre], reemplazo);
  t.after(() => { objeto[nombre] = original; });
}

test("HTTP real contra Express con repositorio simulado, sin PostgreSQL", async (t) => {
  const adminId = randomUUID();
  simularMetodo(t, prisma.user, "findUnique", async () => ({
    id: adminId, name: "Admin ficticio en memoria", surname: "Demo", email: "fixture@example.com", phone: null,
    enabled: true, roleId: randomUUID(), role: { name: "ADMIN" },
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const date = sumarDias(fechaLocal(), 1);
  const startsAt = instanteLocal(date, 540).toISOString();
  const adminToken = generarToken(adminId);
  function payload(serviceIds, quoteVersion = "a".repeat(64)) {
    return { serviceIds, barberId: null, startsAt, quoteVersion, clientName: "Prueba en memoria", clientPhone: "+5491100000000" };
  }
  async function post(route, body, key, admin = false) {
    return fetch(base + route, { method: "POST", headers: {
      "Content-Type": "application/json", "Idempotency-Key": key,
      ...(admin ? { Cookie: "barberos-session=" + adminToken, Origin: "http://127.0.0.1:3001", "X-BarberOS-CSRF": "1" } : {}),
    }, body: JSON.stringify(body) });
  }
  try {
    for (const seleccion of selecciones) {
      await t.test("400 en disponibilidad y ambas creaciones: combo + " + seleccion.map((s) => s.name).join(" + "), async (sub) => {
        const { tx, estado } = transaccionSimulada();
        simularMetodo(sub, prisma, "$transaction", async (run) => run(tx));
        const ids = [combo.id, ...seleccion.map((s) => s.id)];
        const get = await fetch(base + "/api/appointments/availability?date=" + date + "&serviceIds=" + ids.join(","));
        assert.equal(get.status, 400);
        assert.deepEqual(await get.json(), { error: {
          codigo: "SERVICIOS_INCOMPATIBLES",
          mensaje: "Combo completo ya incluye Corte clásico, Barba y Perfilado de cejas. Elegí el combo solo o servicios individuales.",
        } });
        for (const admin of [false, true]) {
          const response = await post(admin ? "/api/appointments" : "/api/public/appointments", payload(ids), randomBytes(32).toString("base64url"), admin);
          assert.equal(response.status, 400);
          assert.equal((await response.json()).error.codigo, "SERVICIOS_INCOMPATIBLES");
        }
        assert.equal(estado.creaciones, 0);
        assert.equal(estado.accesos, 0);
      });
    }
    for (const admin of [false, true]) {
      for (const seleccion of [[combo], componentes]) {
        await t.test("Reserva válida e idempotencia en memoria: " + (admin ? "ADMIN " : "pública ") + seleccion.map((s) => s.name).join(" + "), async (sub) => {
          const { tx, estado } = transaccionSimulada();
          simularMetodo(sub, prisma, "$transaction", async (run) => run(tx));
          const ids = seleccion.map((s) => s.id);
          const quote = await obtenerCotizacion(tx, ids);
          const body = payload(ids, quote.quoteVersion);
          const key = randomBytes(32).toString("base64url");
          const route = admin ? "/api/appointments" : "/api/public/appointments";
          const first = await post(route, body, key, admin);
          assert.equal(first.status, 201);
          const created = (await first.json()).datos;
          assert.equal(created.appointment.totalPrice, seleccion.length === 1 ? "17000.00" : "19000.00");
          assert.equal(created.appointment.totalDurationMin, 60);
          assert.equal(estado.bloqueosServicios, 1);
          const replay = await post(route, body, key, admin);
          assert.equal(replay.status, 200);
          const recovered = (await replay.json()).datos;
          assert.equal(recovered.replayed, true);
          assert.equal(recovered.appointment.id, created.appointment.id);
          assert.equal(estado.creaciones, 1);
          assert.equal(estado.accesos, 2);
        });
      }
    }
    await t.test("Conflicto de catálogo sigue devolviendo 409", async (sub) => {
      const { tx, estado } = transaccionSimulada();
      simularMetodo(sub, prisma, "$transaction", async (run) => run(tx));
      const r = await post("/api/public/appointments", payload([combo.id], "0".repeat(64)), randomBytes(32).toString("base64url"));
      assert.equal(r.status, 409);
      assert.equal((await r.json()).error.codigo, "CATALOGO_CAMBIADO");
      assert.equal(estado.creaciones, 0);
    });
    await t.test("Exclusión de superposición sigue traduciéndose a 409", async (sub) => {
      const { tx } = transaccionSimulada();
      tx.appointment.create = async () => { throw { code: "23P01" }; };
      simularMetodo(sub, prisma, "$transaction", async (run) => run(tx));
      const quote = await obtenerCotizacion(tx, [combo.id]);
      const r = await post("/api/public/appointments", payload([combo.id], quote.quoteVersion), randomBytes(32).toString("base64url"));
      assert.equal(r.status, 409);
      assert.equal((await r.json()).error.codigo, "HORARIO_OCUPADO");
    });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
