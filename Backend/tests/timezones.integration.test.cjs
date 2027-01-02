const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { Client } = require('pg');
const { PrismaClient } = require('../dist/generated/prisma/client');
const { PrismaPgInstants } = require('../dist/shared/db/prisma-pg-instants');
const { instanteLocal, sumarDias, fechaLocal } = require('../dist/shared/utils/dates');
const { baseUrl, authHeaders, crearCuentaPrueba, iniciarSesionPrueba } = require('./helpers/auth-fixtures.cjs');

test('Instantes: HTTP, PostgreSQL y Prisma coinciden sin depender de TimeZone ni reinterpretar reservas',
  { skip: process.env.BARBEROS_INTEGRATION !== '1', timeout: 90000 }, async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.equal(url.hostname, '127.0.0.1'); assert.equal(url.pathname, '/barberos');
    const db = new Client({ connectionString: url.toString() });
    const prisma = new PrismaClient({ adapter: new PrismaPgInstants({ connectionString: url.toString(), max: 1 }) });
    const date = sumarDias(fechaLocal(), 1);
    const expectedStart = instanteLocal(date).toISOString();
    const expectedEnd = instanteLocal(sumarDias(date, 1)).toISOString();
    const result = { serverTimeZone: null, fullDay: {}, reservation: {}, sessionZones: [] };
    const accounts = [], profiles = [], services = [];
    let token;
    async function request(method, route, body, expected = 200, extra = {}) {
      const response = await fetch(baseUrl + route, { method, headers: {
        ...authHeaders(extra.admin ? token : undefined), ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(extra.access ? { 'X-Appointment-Token': extra.access } : {}), ...(extra.key ? { 'Idempotency-Key': extra.key } : {}),
      }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10000) });
      assert.equal(response.status, expected, `${method} ${route}`);
      return expected === 204 ? undefined : (await response.json()).datos;
    }
    try {
      await db.connect();
      result.serverTimeZone = (await db.query('SHOW TimeZone')).rows[0].TimeZone;
      const admin = await crearCuentaPrueba(db, 'ADMIN'), barber = await crearCuentaPrueba(db, 'BARBER');
      accounts.push(admin.id, barber.id); token = await iniciarSesionPrueba(admin);
      const service = await request('POST', '/api/services', { name: `Zona ${crypto.randomUUID()}`, price: '123.45', durationMin: 30 }, 201, { admin: true });
      services.push(service.id);
      const profile = await request('POST', '/api/barbers', { userId: barber.id, displayName: 'Ficticio zona horaria' }, 201, { admin: true });
      profiles.push(profile.id);
      await request('PUT', `/api/barbers/${profile.id}/services`, { serviceIds: [service.id] }, 200, { admin: true });
      const schedule = await request('GET', `/api/barbers/${profile.id}/schedule`, undefined, 200, { admin: true });
      await request('PUT', `/api/barbers/${profile.id}/schedule`, { version: schedule.version, intervals: Array.from({ length: 7 }, (_, i) => ({ weekday: i + 1, start: '00:00', end: '24:00' })) }, 200, { admin: true });
      const query = `/api/appointments/availability?date=${date}&barberId=${profile.id}&serviceIds=${service.id}`;
      const before = await request('GET', query);
      assert.equal(before.slots[0].startsAt, expectedStart);
      const block = await request('POST', `/api/barbers/${profile.id}/blocks`, { date, kind: 'TIME_OFF' }, 201, { admin: true });
      assert.equal(block.startsAt, expectedStart); assert.equal(block.endsAt, expectedEnd);
      const stored = (await db.query('SELECT starts_at, ends_at FROM schedule_blocks WHERE id=$1', [block.id])).rows[0];
      assert.equal(stored.starts_at.toISOString(), expectedStart); assert.equal(stored.ends_at.toISOString(), expectedEnd);
      const listed = await request('GET', `/api/barbers/${profile.id}/blocks?from=${date}&to=${date}`, undefined, 200, { admin: true });
      assert.equal(listed.find(b => b.id === block.id).startsAt, expectedStart);
      assert.equal((await request('GET', query)).slots.length, 0);
      result.fullDay = { expectedStart, expectedEnd, httpStart: block.startsAt, databaseStart: stored.starts_at.toISOString(), blockedSlots: 0 };
      await request('DELETE', `/api/barbers/${profile.id}/blocks/${block.id}`, undefined, 204, { admin: true });
      const quote = await request('GET', query);
      assert.deepEqual(quote.slots, before.slots);
      const key = crypto.randomBytes(32).toString('base64url');
      const payload = { serviceIds: [service.id], barberId: profile.id, startsAt: quote.slots[0].startsAt, quoteVersion: quote.quoteVersion, clientName: 'Ficticio regresión zona', clientPhone: '+5491100000000' };
      const created = await request('POST', '/api/public/appointments', payload, 201, { key });
      assert.equal(created.appointment.startsAt, payload.startsAt);
      const appointmentId = created.appointment.id;
      const snapshot = (await db.query('SELECT * FROM appointments WHERE id=$1', [appointmentId])).rows[0];
      assert.equal(snapshot.starts_at.toISOString(), payload.startsAt);
      assert.equal(snapshot.ends_at.toISOString(), new Date(Date.parse(payload.startsAt) + 1800000).toISOString());
      assert.ok(!(await request('GET', query)).slots.some(s => s.startsAt === payload.startsAt));

      // Fechas ya almacenadas por un escritor SQL con zona explícita: lectura no debe mover su epoch.
      const legacyId = crypto.randomUUID();
      const legacyInstant = new Date('2027-01-01T06:00:00.000Z');
      await db.query("INSERT INTO schedule_blocks (id,barber_id,starts_at,ends_at,kind,updated_at) VALUES ($1,$2,$3,$4,'TIME_OFF',now())", [legacyId, profile.id, legacyInstant, new Date(+legacyInstant + 3600000)]);
      for (const zone of ['UTC', 'America/Buenos_Aires']) {
        await prisma.$transaction(async tx => {
          await tx.$queryRaw`SELECT set_config('TimeZone', ${zone}, true)`;
          const [session] = await tx.$queryRaw`SELECT current_setting('TimeZone') AS zone`;
          assert.equal(session.zone, zone);
          const legacy = await tx.scheduleBlock.findUniqueOrThrow({ where: { id: legacyId } });
          assert.equal(legacy.startsAt.toISOString(), legacyInstant.toISOString());
          const existing = await tx.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
          assert.equal(existing.startsAt.toISOString(), snapshot.starts_at.toISOString());
          assert.equal(existing.endsAt.toISOString(), snapshot.ends_at.toISOString());
          const start = new Date('2027-01-01T02:30:00.123Z');
          const [roundTrip] = await tx.$queryRaw`SELECT ${start}::timestamptz AS instant, ARRAY[${start}::timestamptz, NULL] AS instants`;
          assert.equal(roundTrip.instant.toISOString(), start.toISOString());
          assert.equal(roundTrip.instants[0].toISOString(), start.toISOString()); assert.equal(roundTrip.instants[1], null);
          const written = await tx.scheduleBlock.create({ data: { barberId: profile.id, startsAt: start, endsAt: new Date(+start + 3600000), kind: 'BREAK' } });
          assert.equal(written.startsAt.toISOString(), start.toISOString());
          const read = await tx.scheduleBlock.findUniqueOrThrow({ where: { id: written.id } });
          assert.equal(read.startsAt.toISOString(), start.toISOString());
          const [database] = await tx.$queryRaw`SELECT extract(epoch FROM starts_at)::float8 AS epoch FROM schedule_blocks WHERE id=${written.id}::uuid`;
          assert.equal(database.epoch, +start / 1000);
          const [still] = await tx.$queryRaw`SELECT current_setting('TimeZone') AS zone`;
          assert.equal(still.zone, zone, 'La solución no fuerza UTC en la sesión');
          result.sessionZones.push({ zone, writtenInstant: read.startsAt.toISOString(), legacyInstant: legacy.startsAt.toISOString(), unchangedSession: true });
        });
      }
      await prisma.$disconnect();
      const reconnected = await prisma.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
      assert.equal(reconnected.startsAt.toISOString(), snapshot.starts_at.toISOString(), 'Reconectar conserva el codec de instantes');
      result.reconnectedExistingReservation = true;
      assert.deepEqual((await db.query('SELECT * FROM appointments WHERE id=$1', [appointmentId])).rows[0], snapshot, 'Consultar en distintas zonas no modifica una reserva existente');
      assert.equal((await db.query('SELECT starts_at FROM schedule_blocks WHERE id=$1', [legacyId])).rows[0].starts_at.toISOString(), legacyInstant.toISOString(), 'Sin reparación automática de instantes históricos');
      const route = `/api/public/appointments/${appointmentId}`;
      assert.equal((await request('GET', route, undefined, 200, { access: created.managementToken })).startsAt, payload.startsAt);
      await request('POST', route + '/cancel', undefined, 200, { access: created.managementToken });
      assert.ok((await request('GET', query)).slots.some(s => s.startsAt === payload.startsAt));
      result.reservation = { expectedStart: payload.startsAt, httpStart: created.appointment.startsAt, databaseStart: snapshot.starts_at.toISOString(), snapshotPreserved: true, cancelledSlotReleased: true };
      console.log(JSON.stringify(result, null, 2));
    } finally {
      try {
        await db.query("UPDATE appointments SET status='CANCELLED',cancelled_at=now() WHERE barber_id=ANY($1::uuid[])", [profiles]);
        await db.query('UPDATE schedule_blocks SET active=false WHERE barber_id=ANY($1::uuid[])', [profiles]);
        await db.query('UPDATE barber_profiles SET active=false WHERE id=ANY($1::uuid[])', [profiles]);
        await db.query('UPDATE services SET active=false WHERE id=ANY($1::uuid[])', [services]);
        await db.query('UPDATE users SET enabled=false WHERE id=ANY($1::uuid[])', [accounts]);
      } finally { await prisma.$disconnect(); await db.end(); }
    }
  });
