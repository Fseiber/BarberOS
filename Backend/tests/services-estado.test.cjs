const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");

// Proceso aislado: Prisma simulado en memoria, nunca se conecta a PostgreSQL.
process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/no_database";
process.env.JWT_SECRET = randomBytes(32).toString("base64");
process.env.JWT_ISSUER = "services-unit-tests";
process.env.JWT_AUDIENCE = "services-unit-tests";
const { Prisma } = require("../src/generated/prisma/client.ts");
const { prisma } = require("../src/shared/db/connection.ts");
const { generarToken } = require("../src/modules/auth/auth.tokens.ts");
const app = require("../src/app.ts").default;

function simular(t, objeto, nombre, reemplazo) {
  const original = objeto[nombre];
  objeto[nombre] = reemplazo;
  t.after(() => { objeto[nombre] = original; });
}

const ahora = new Date();
function servicio(name, active) {
  return { id: randomUUID(), name, description: null, price: new Prisma.Decimal("1000"), durationMin: 30, active, createdAt: ahora, updatedAt: ahora };
}

test("Filtro de estado, permisos y reactivación (HTTP real, Prisma simulado)", async (t) => {
  const catalogo = [servicio("Activo en memoria", true), servicio("Inactivo en memoria", false)];
  const consultas = [];
  const actualizaciones = [];
  const usuarios = { [randomUUID()]: "ADMIN", [randomUUID()]: "BARBER" };
  const [adminId, barberId] = Object.keys(usuarios);
  simular(t, prisma.user, "findUnique", async ({ where }) => ({
    id: where.id, name: "Ficticio", surname: "Demo", email: "fixture@example.com", phone: null,
    enabled: true, roleId: randomUUID(), role: { name: usuarios[where.id] },
  }));
  const filtrar = (where) => catalogo.filter((s) => where.active === undefined || s.active === where.active);
  simular(t, prisma.service, "findMany", async ({ where }) => { consultas.push(where); return filtrar(where); });
  simular(t, prisma.service, "count", async ({ where }) => filtrar(where).length);
  simular(t, prisma, "$transaction", async (operaciones) => Promise.all(operaciones));
  simular(t, prisma.service, "update", async ({ where, data }) => {
    actualizaciones.push({ where, data });
    const s = catalogo.find((x) => x.id === where.id && x.active === where.active);
    if (!s) throw new Prisma.PrismaClientKnownRequestError("No encontrado", { code: "P2025", clientVersion: "test" });
    return { ...s, ...data };
  });

  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/api/services";
  const auth = (id) => ({ Cookie: "barberos-session=" + generarToken(id), Origin: "http://127.0.0.1:3001", "X-BarberOS-CSRF": "1" });
  try {
    await t.test("Catálogo público sin filtro: solo activos", async () => {
      const r = await fetch(base);
      assert.equal(r.status, 200);
      const cuerpo = await r.json();
      assert.deepEqual(cuerpo.datos.map((s) => s.name), ["Activo en memoria"]);
      assert.equal(cuerpo.datos[0].price, "1000.00");
      assert.deepEqual(consultas.at(-1), { active: true });
      assert.equal((await fetch(base + "?estado=activos")).status, 200);
    });
    await t.test("Sin token, inactivos y todos devuelven 401", async () => {
      for (const estado of ["inactivos", "todos"]) assert.equal((await fetch(base + "?estado=" + estado)).status, 401);
    });
    await t.test("BARBER recibe 403 al listar inactivos y al activar", async () => {
      assert.equal((await fetch(base + "?estado=inactivos", { headers: auth(barberId) })).status, 403);
      const r = await fetch(base + "/" + catalogo[1].id + "/activar", { method: "PATCH", headers: auth(barberId) });
      assert.equal(r.status, 403);
      assert.equal(actualizaciones.length, 0);
    });
    await t.test("ADMIN consulta inactivos y todos", async () => {
      const inactivos = await (await fetch(base + "?estado=inactivos", { headers: auth(adminId) })).json();
      assert.deepEqual(inactivos.datos.map((s) => s.name), ["Inactivo en memoria"]);
      assert.deepEqual(consultas.at(-1), { active: false });
      const todos = await (await fetch(base + "?estado=todos", { headers: auth(adminId) })).json();
      assert.equal(todos.datos.length, 2);
      assert.deepEqual(consultas.at(-1), {});
    });
    await t.test("Estado inválido: 400", async () => {
      assert.equal((await fetch(base + "?estado=otro", { headers: auth(adminId) })).status, 400);
    });
    await t.test("ADMIN reactiva un inactivo; uno activo o inexistente da 404", async () => {
      const r = await fetch(base + "/" + catalogo[1].id + "/activar", { method: "PATCH", headers: auth(adminId) });
      assert.equal(r.status, 200);
      const { datos } = await r.json();
      assert.equal(datos.active, true);
      assert.deepEqual(actualizaciones.at(-1), { where: { id: catalogo[1].id, active: false }, data: { active: true } });
      for (const id of [catalogo[0].id, randomUUID()]) {
        const fallo = await fetch(base + "/" + id + "/activar", { method: "PATCH", headers: auth(adminId) });
        assert.equal(fallo.status, 404);
        assert.equal((await fallo.json()).error.codigo, "SERVICIO_NO_ENCONTRADO");
      }
      assert.equal((await fetch(base + "/no-es-uuid/activar", { method: "PATCH", headers: auth(adminId) })).status, 400);
    });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
