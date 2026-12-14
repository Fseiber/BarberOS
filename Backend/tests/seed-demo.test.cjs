const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { hashPassword, verifyPassword } = require("../src/modules/auth/passwords.ts");
const { demoConnection, seedDemo, demoServices, demoBarbers, demoIntervals } = require("../scripts/demo-seed.ts");

// Direcciones ficticias: este archivo nunca construye un cliente de base de datos.
const env = { NODE_ENV: "test", DEMO_DATABASE_URL: "postgresql://localhost:1/barberos_demo" };
function mock() {
  let state = { roles: [{ id: "barber-role", name: "BARBER" }], services: [], users: [], profiles: [], assignments: [], intervals: [] };
  let transactions = 0;
  const find = (rows, where) => rows.find((row) => Object.entries(where).every(([k, v]) => row[k] === v)) ?? null;
  const prisma = { async $transaction(work, options) {
    transactions++;
    assert.equal(options.isolationLevel, "Serializable");
    const draft = structuredClone(state);
    const tx = {
      role: { findUnique: async ({ where }) => find(draft.roles, where) },
      service: {
        findUnique: async ({ where }) => find(draft.services, where),
        create: async ({ data }) => {
          assert.ok(!draft.services.some((s) => s.id === data.id || s.name === data.name));
          draft.services.push({ ...data, active: true });
        },
      },
      user: {
        findUnique: async ({ where }) => find(draft.users, where),
        create: async ({ data: { barberProfile, ...user } }) => {
          assert.ok(!draft.users.some((u) => u.id === user.id || u.email === user.email));
          const { services, intervals, ...profile } = barberProfile.create;
          assert.ok(!draft.profiles.some((p) => p.id === profile.id));
          draft.users.push(user);
          draft.profiles.push({ ...profile, userId: user.id });
          draft.assignments.push(...services.create.map((s) => ({ ...s, barberId: profile.id, active: true })));
          draft.intervals.push(...intervals.create.map((i) => ({ ...i, barberId: profile.id, active: true })));
        },
      },
      // Sin métodos de update/delete/upsert ni modelos de reservas.
    };
    const result = await work(tx);
    state = draft;
    return result;
  } };
  return { prisma, state: () => state, transactions: () => transactions };
}
const fakeHash = async () => "hash-de-prueba";

test("carga exacta y segunda ejecución sin duplicados ni cambios", async () => {
  const db = mock();
  assert.deepEqual(await seedDemo(db.prisma, env, fakeHash), {
    servicesCreated: 4, barbersCreated: 4, servicesSkipped: 0, barbersSkipped: 0,
  });
  const before = structuredClone(db.state());
  assert.equal(before.profiles.length, 4);
  assert.equal(before.assignments.length, 16);
  assert.equal(before.intervals.length, 48);
  assert.deepEqual(before.services.map(({ name, price, durationMin }) => ({ name, price, durationMin })),
    demoServices.map(({ name, price, durationMin }) => ({ name, price, durationMin })));
  assert.deepEqual(before.users.map((u) => u.name), ["Facu", "Mati", "Gustavo", "Gabriel"]);
  assert.ok(before.users.every((u) => u.roleId === "barber-role"));
  for (const profile of before.profiles) {
    assert.deepEqual(before.intervals.filter((i) => i.barberId === profile.id)
      .map(({ weekday, startMinute, endMinute }) => ({ weekday, startMinute, endMinute })), demoIntervals);
    assert.equal(before.assignments.filter((s) => s.barberId === profile.id).length, 4);
  }
  assert.ok(before.intervals.every((i) => i.weekday >= 1 && i.weekday <= 6));
  assert.deepEqual(await seedDemo(db.prisma, env, fakeHash), {
    servicesCreated: 0, barbersCreated: 0, servicesSkipped: 4, barbersSkipped: 4,
  });
  assert.deepEqual(db.state(), before);
});

test("preserva ediciones, bajas, credenciales y relaciones eliminadas", async () => {
  const db = mock();
  await seedDemo(db.prisma, env, fakeHash);
  Object.assign(db.state().services[0], { name: "Servicio editado", price: "999.00", active: false });
  Object.assign(db.state().users[0], { name: "Otro nombre", email: "editado@example.invalid", passwordHash: "otro-hash", enabled: false });
  Object.assign(db.state().profiles[0], { displayName: "Editado", active: false, scheduleVersion: 9 });
  db.state().assignments[0].active = false;
  db.state().intervals[0].startMinute = 600;
  db.state().intervals.pop();
  db.state().profiles.pop();
  const before = structuredClone(db.state());
  await seedDemo(db.prisma, env, fakeHash);
  assert.deepEqual(db.state(), before);
});

for (const collision of ["servicio", "email", "perfil"]) {
  test(`colisión de ${collision}: rollback completo sin apropiarse de registros`, async () => {
    const db = mock();
    if (collision === "servicio") db.state().services.push({ id: "ajeno", name: demoServices[2].name });
    if (collision === "email") db.state().users.push({ id: "ajeno", email: demoBarbers[2].email });
    if (collision === "perfil") db.state().profiles.push({ id: demoBarbers[2].profileId, userId: "ajeno" });
    const before = structuredClone(db.state());
    await assert.rejects(seedDemo(db.prisma, env, fakeHash));
    assert.deepEqual(db.state(), before);
  });
}

test("sin BARBER no crea ni cambia roles", async () => {
  const db = mock();
  db.state().roles = [];
  const before = structuredClone(db.state());
  await assert.rejects(seedDemo(db.prisma, env, fakeHash), /Falta el rol BARBER/);
  assert.deepEqual(db.state(), before);
});

for (const overrides of [
  { NODE_ENV: "production" }, { NODE_ENV: "" }, { NODE_ENV: "staging" },
  { APP_ENV: "production" }, { ENVIRONMENT: "PROD" }, { VERCEL_ENV: "production" },
  { RAILWAY_ENVIRONMENT_NAME: "production" },
  { DEMO_DATABASE_URL: "" },
  { DEMO_DATABASE_URL: "postgresql://localhost/barberos" },
  { DEMO_DATABASE_URL: "postgresql://localhost/%62arberos" },
  { DEMO_DATABASE_URL: "postgresql://remote.invalid/barberos_demo" },
  { DEMO_DATABASE_URL: "postgresql://localhost/barberos_demo?options=x" },
  { DEMO_DATABASE_URL: "postgresql://localhost/barberos_demo#x" },
  { DEMO_DATABASE_URL: "https://localhost/barberos_demo" },
]) {
  test("rechaza configuración insegura antes de acceder al mock: " + JSON.stringify(overrides), async () => {
    const db = mock();
    let hashes = 0;
    await assert.rejects(seedDemo(db.prisma, { ...env, ...overrides }, async () => { hashes++; return "hash"; }));
    assert.equal(db.transactions(), 0);
    assert.equal(hashes, 0);
  });
}

test("DATABASE_URL nunca es un fallback", () => {
  assert.throws(() => demoConnection({ NODE_ENV: "test", DATABASE_URL: env.DEMO_DATABASE_URL }));
  assert.equal(demoConnection({ ...env, DATABASE_URL: "postgresql://localhost/barberos" }), env.DEMO_DATABASE_URL);
});

test("contraseñas locales inválidas se rechazan antes de escribir y sin exponerlas", async () => {
  for (const value of ["", "x".repeat(11), "x".repeat(73), "é".repeat(37), " ".repeat(12)]) {
    const db = mock();
    await assert.rejects(seedDemo(db.prisma, { ...env, DEMO_PASSWORD_FACU: value }, fakeHash),
      (error) => error.message.startsWith("DEMO_PASSWORD_FACU debe tener"));
    assert.equal(db.transactions(), 0);
  }
});

test("credenciales locales se hashean; generación independiente con Bcrypt", async () => {
  const db = mock(), supplied = randomBytes(24).toString("base64url"), captured = [];
  // Hash real sobre un mock, sin conectar PostgreSQL.
  await seedDemo(db.prisma, { ...env, DEMO_PASSWORD_FACU: supplied }, async (value) => {
    captured.push(value);
    return hashPassword(value);
  });
  assert.equal(captured[0], supplied);
  assert.equal(new Set(captured).size, 4);
  assert.ok(captured.slice(1).every((p) => /^[A-Za-z0-9_-]{43}$/.test(p)));
  for (const [i, user] of db.state().users.entries()) {
    assert.match(user.passwordHash, /^\$2[aby]\$12\$/);
    assert.ok(await verifyPassword(user.passwordHash, captured[i]));
  }
  assert.ok(captured.every((p) => !JSON.stringify(db.state()).includes(p)));
});

test("CLI rechaza producción sin mostrar conexión ni credenciales", () => {
  const marker = randomBytes(24).toString("hex");
  const run = spawnSync(process.execPath, ["--import", "tsx", "scripts/seed-demo.ts"], {
    cwd: require("node:path").resolve(__dirname, ".."), encoding: "utf8",
    env: { ...process.env, NODE_ENV: "production", DEMO_DATABASE_URL: `postgresql://u:${marker}@localhost:1/barberos`, DEMO_PASSWORD_FACU: marker },
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /producción/);
  assert.ok(!(run.stdout + run.stderr).includes(marker));
});
