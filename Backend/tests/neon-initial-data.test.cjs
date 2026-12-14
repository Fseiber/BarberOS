const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");
const { demoConnection } = require("../scripts/demo-seed.ts");
const { initializeNeonDemo } = require("../scripts/neon-initial-data.ts");
const { neonDemoFingerprint, NEON_INITIAL_DATA_SCOPE } = require("../scripts/neon-demo-authorization.ts");

const url = "postgresql://fixture:fixture-only@ep-initial.us-east-2.aws.neon.tech/demo?sslmode=require";
const env = { NODE_ENV: "production", DEMO_DATABASE_URL: url, NEON_INITIAL_DATA_CONFIRM: NEON_INITIAL_DATA_SCOPE };
const authorization = { scope: NEON_INITIAL_DATA_SCOPE, targetFingerprint: neonDemoFingerprint(url) };
const admin = () => ({ name: "Admin", surname: "Mock", email: "admin@example.invalid", password: randomBytes(32).toString("base64url") });

function mock() {
  let state = { roles: [], services: [], users: [], profiles: [], assignments: [], intervals: [] };
  let transactions = 0;
  const find = (rows, where) => rows.find((row) => Object.entries(where).every(([key, value]) => row[key] === value)) ?? null;
  return { state: () => state, transactions: () => transactions, prisma: { async $transaction(work, options) {
    transactions++;
    assert.equal(options.isolationLevel, "Serializable");
    const draft = structuredClone(state);
    const tx = {
      role: {
        async upsert({ where, create, update }) {
          assert.deepEqual(update, {});
          const existing = find(draft.roles, where);
          if (existing) return existing;
          const role = { id: randomUUID(), ...create }; draft.roles.push(role); return role;
        },
        async findUnique({ where }) { return find(draft.roles, where); },
      },
      service: {
        async findUnique({ where }) { return find(draft.services, where); },
        async create({ data }) { draft.services.push({ ...data, active: true }); },
      },
      user: {
        async findUnique({ where }) { return find(draft.users, where); },
        async findFirst({ where }) { return draft.users.find((u) => u.enabled && u.role.name === where.role.name) ?? null; },
        async create({ data }) {
          assert.ok(!draft.users.some((u) => u.email === data.email));
          const { barberProfile, ...rest } = data;
          const user = { id: randomUUID(), enabled: true, ...rest, role: draft.roles.find((r) => r.id === rest.roleId) };
          draft.users.push(user);
          if (barberProfile) {
            const { services, intervals, ...profile } = barberProfile.create;
            draft.profiles.push({ ...profile, userId: user.id, active: true });
            draft.assignments.push(...services.create.map((s) => ({ ...s, barberId: profile.id })));
            draft.intervals.push(...intervals.create.map((i) => ({ ...i, barberId: profile.id })));
          }
          return { id: user.id };
        },
      },
      async $executeRaw(parts) { assert.match(parts.join(""), /pg_advisory_xact_lock/); return 1; },
    };
    const result = await work(tx);
    state = draft;
    return result;
  } } };
}

test("seed habitual sigue bloqueado en producción y no acepta Neon por variables solamente", () => {
  assert.throws(() => demoConnection(env), /producción/);
  assert.throws(() => demoConnection({ ...env, NODE_ENV: "development" }), /local/);
  assert.throws(() => demoConnection({ NODE_ENV: "test", DEMO_DATABASE_URL: "postgresql://localhost/barberos" }), /barberos_demo/);
});

test("excepción requiere confirmación y fingerprint exactos; no permite otra base ni localhost", async () => {
  for (const overrides of [ { NEON_INITIAL_DATA_CONFIRM: "" },
    { DEMO_DATABASE_URL: url.replace("/demo?", "/otra?") },
    { DEMO_DATABASE_URL: url.replace("ep-initial.", "ep-otro.") },
    { DEMO_DATABASE_URL: url.replace("sslmode=require", "sslmode=disable") },
    { DEMO_DATABASE_URL: "postgresql://localhost/barberos" } ]) {
    const db = mock();
    await assert.rejects(initializeNeonDemo(db.prisma, { ...env, ...overrides }, authorization, admin()));
    assert.equal(db.transactions(), 0);
  }
  assert.throws(() => demoConnection(env, { ...authorization, scope: "otra" }));
  assert.equal(demoConnection(env, authorization), url);
});

test("roles + demo + bootstrap existente: dos ejecuciones conservan todas las filas", async () => {
  const db = mock(), administrator = admin();
  const first = await initializeNeonDemo(db.prisma, env, authorization, administrator);
  assert.equal(first.adminCreated, true);
  assert.equal(first.servicesCreated, 4);
  assert.equal(first.barbersCreated, 4);
  const snapshot = structuredClone(db.state());
  assert.equal(snapshot.roles.length, 3);
  assert.equal(snapshot.users.length, 5);
  assert.equal(snapshot.profiles.length, 4);
  assert.equal(snapshot.assignments.length, 16);
  assert.equal(snapshot.intervals.length, 48);
  assert.equal(snapshot.users.filter((u) => u.role.name === "ADMIN").length, 1);
  assert.ok(snapshot.users.every((u) => /^\$2[aby]\$12\$/.test(u.passwordHash)));
  const second = await initializeNeonDemo(db.prisma, env, authorization, administrator);
  assert.equal(second.adminCreated, false);
  assert.equal(second.servicesCreated, 0);
  assert.equal(second.barbersCreated, 0);
  assert.deepEqual(db.state(), snapshot);
});

test("colisión de servicio hace rollback de toda la carga, incluidos roles", async () => {
  const db = mock(); db.state().services.push({ id: randomUUID(), name: "Barba" });
  const before = structuredClone(db.state());
  await assert.rejects(initializeNeonDemo(db.prisma, env, authorization, admin()));
  assert.deepEqual(db.state(), before);
});

test("no reemplaza un ADMIN existente ni sus credenciales", async () => {
  const db = mock();
  db.state().users.push({ id: randomUUID(), email: "ajeno@example.invalid", enabled: true, role: { name: "ADMIN" }, passwordHash: "ajeno" });
  const before = structuredClone(db.state());
  await assert.rejects(initializeNeonDemo(db.prisma, env, authorization, admin()), /ADMIN ajeno/);
  assert.deepEqual(db.state(), before);
});
