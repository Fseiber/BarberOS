// Diagnóstico exclusivamente contra el clúster y API locales del ejecutor aislado.
const path = require('node:path');
const assert = require('node:assert/strict');
const backend = path.resolve(__dirname, '../../Backend');
const { Client, Pool } = require(path.join(backend, 'node_modules/pg'));
const { PrismaPg } = require(path.join(backend, 'node_modules/@prisma/adapter-pg'));
const { PrismaClient } = require(path.join(backend, 'dist/generated/prisma/client'));
const { instanteLocal, sumarDias, fechaLocal } = require(path.join(backend, 'dist/shared/utils/dates'));
const { crearCuentaPrueba, iniciarSesionPrueba, authHeaders, baseUrl } = require(path.join(backend, 'tests/helpers/auth-fixtures.cjs'));
const target = new URL(process.env.DATABASE_URL);
assert.equal(target.hostname, '127.0.0.1');
assert.equal(target.pathname, '/barberos');
assert.equal(process.env.BARBEROS_INTEGRATION, '1');
const db = new Client({ connectionString: target.toString() });
const wire = [];
const fixed = process.env.BARBEROS_AUDIT_TRACE_FIXED === '1';
const config = { connectionString: target.toString(), max: 1 };
const factory = fixed
  ? new (require(path.join(backend, 'dist/shared/db/prisma-pg-instants')).PrismaPgInstants)(config)
  : new PrismaPg(new Pool(config), { disposeExternalPool: true });
const connect = factory.connect.bind(factory);
factory.connect = async () => {
  const adapter = await connect();
  const pool = adapter.underlyingDriver();
  const originalQuery = pool.query.bind(pool);
  pool.query = function(config, ...args) {
    if (config && typeof config === 'object') wire.push({ sql: config.text, values: config.values });
    return originalQuery(config, ...args);
  };
  const query = adapter.queryRaw.bind(adapter);
  adapter.queryRaw = data => { wire.push({ prismaArgs: data.args, argTypes: data.argTypes }); return query(data); };
  return adapter;
};
const prisma = new PrismaClient({ adapter: factory });
(async () => {
  await db.connect();
  const admin = await crearCuentaPrueba(db, 'ADMIN');
  const barber = await crearCuentaPrueba(db, 'BARBER');
  const token = await iniciarSesionPrueba(admin);
  async function request(route, body) {
    const response = await fetch(baseUrl + route, { method: 'POST', headers: { ...authHeaders(token), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal(response.status, 201);
    return (await response.json()).datos;
  }
  const profile = await request('/api/barbers', { userId: barber.id, displayName: 'Diagnóstico ficticio zona' });
  const date = sumarDias(fechaLocal(), 2);
  const expected = instanteLocal(date);
  const block = await request(`/api/barbers/${profile.id}/blocks`, { date, kind: 'TIME_OFF' });
  const native = (await db.query('SELECT starts_at::text AS text, starts_at, extract(epoch FROM starts_at)::double precision AS epoch, pg_typeof(starts_at)::text AS type, current_setting($2) AS timezone FROM schedule_blocks WHERE id=$1', [block.id, 'TimeZone'])).rows[0];
  const read = await prisma.scheduleBlock.findUniqueOrThrow({ where: { id: block.id } });
  wire.length = 0;
  const direct = await prisma.scheduleBlock.create({ data: { barberId: profile.id, startsAt: expected, endsAt: instanteLocal(sumarDias(date, 1)), kind: 'TIME_OFF' } });
  const storedDirect = (await db.query('SELECT starts_at::text AS text, starts_at, extract(epoch FROM starts_at)::double precision AS epoch FROM schedule_blocks WHERE id=$1', [direct.id])).rows[0];
  console.log(JSON.stringify({ fixed, httpRequest: { date, kind: 'TIME_OFF' }, calendarToInstant: expected.toISOString(), httpResponseStart: block.startsAt, nativePg: native, prismaRead: read.startsAt, prismaDirectWriteRead: direct.startsAt, prismaDirectStored: storedDirect, adapterWire: wire }, null, 2));
})().finally(async () => { await prisma.$disconnect(); await db.end(); }).catch(error => { console.error(error.message); process.exitCode = 1; });
