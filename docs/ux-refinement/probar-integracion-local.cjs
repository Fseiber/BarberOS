// Instalación temporal, real y aislada. No lee URLs de base ni secretos del usuario.
// node docs/ux-refinement/probar-integracion-local.cjs
// PostgreSQL ya instalado; opcional BARBEROS_PG_BIN para localizar sus ejecutables.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const backend = path.join(root, 'Backend');
const evidence = path.join(__dirname, 'evidencia');
const prefix = process.env.BARBEROS_AUDIT_EVIDENCE_PREFIX || 'cierre-local';
assert.match(prefix, /^[a-z0-9-]+$/, 'Prefijo de evidencia local inválido');
const pgBin = process.env.BARBEROS_PG_BIN || 'C:/Program Files/PostgreSQL/18/bin';
const postgresTimeZone = process.env.BARBEROS_AUDIT_PG_TIMEZONE || 'UTC';
assert.ok(['UTC', 'America/Buenos_Aires', 'America/Argentina/Buenos_Aires'].includes(postgresTimeZone), 'Zona de PostgreSQL de pruebas no admitida');
const temporaryRoot = fs.realpathSync(os.tmpdir());
let cluster, env, apiProcess, pgStarted = false;
const password = crypto.randomBytes(32).toString('hex');
const jwtSecret = crypto.randomBytes(48).toString('base64');
let databaseUrl;
const outcome = { date: new Date().toISOString(), isolated: true, productionAccess: false, suites: [], persistence: {}, success: false };

function clean(text) {
  let value = String(text);
  for (const secret of [password, jwtSecret, databaseUrl].filter(Boolean)) value = value.replaceAll(secret, '[REDACTED]');
  return value;
}
function note(text) { console.log(clean(text)); }
function write(name, text) { fs.writeFileSync(path.join(evidence, `${prefix}-${name}`), clean(text)); }
function command(exe, args, label) {
  // Los descendientes de pg_ctl heredan handles en Windows: un archivo evita esperar EOF de un pipe abierto por el servidor.
  const rawLog = path.join(cluster, `${label}.raw.log`);
  const log = fs.openSync(rawLog, 'w');
  let result;
  try { result = spawnSync(exe, args, { cwd: backend, env, stdio: ['ignore', log, log], windowsHide: true, timeout: 180000 }); }
  finally { fs.closeSync(log); }
  write(`${label}.txt`, fs.readFileSync(rawLog, 'utf8') + (result.error ? '\n' + result.error.message : ''));
  assert.equal(result.status, 0, `${label} no aprobó; ver evidencia`);
  note(`${label}: OK`);
}
function node(args, label) { command(process.execPath, args, label); }
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
function pg(executable, args, label) { command(path.join(pgBin, `${executable}.exe`), args, label); }
function startPostgres(label) {
  pg('pg_ctl', ['-D', path.join(cluster, 'data'), '-l', path.join(cluster, 'postgres.log'), '-o', `-h 127.0.0.1 -p ${outcome.postgresPort} -c timezone=${postgresTimeZone}`, '-w', '-t', '30', 'start'], label);
  pgStarted = true;
}
function stopPostgres(label) {
  if (!cluster || !fs.existsSync(path.join(cluster, 'data', 'PG_VERSION'))) return;
  const status = spawnSync(path.join(pgBin, 'pg_ctl.exe'), ['-D', path.join(cluster, 'data'), 'status'], { windowsHide: true, stdio: 'ignore' }).status;
  if (status === 3) { pgStarted = false; return; }
  assert.equal(status, 0, 'No se pudo verificar el estado del clúster temporal; conservarlo sin borrar');
  pg('pg_ctl', ['-D', path.join(cluster, 'data'), '-m', 'fast', '-w', '-t', '30', 'stop'], label);
  pgStarted = false;
}
async function startApi() {
  const log = fs.openSync(path.join(cluster, 'express.log'), 'a');
  apiProcess = spawn(process.execPath, ['--require', path.join(cluster, 'observe.cjs'), 'dist/server.js'], {
    cwd: backend, env, windowsHide: true, stdio: ['ignore', log, log],
  });
  fs.closeSync(log);
  let spawnFailure;
  apiProcess.once('error', error => { spawnFailure = error; });
  for (let i = 0; i < 150; i++) {
    if (spawnFailure || apiProcess.exitCode !== null) throw new Error('Express no pudo iniciar; ver evidencia');
    try { const response = await fetch(`${outcome.apiUrl}/api/health`, { signal: AbortSignal.timeout(1000) }); if (response.ok) return; } catch { /* esperar arranque local */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Express no respondió health dentro del plazo');
}
async function stopApi() {
  if (!apiProcess) return;
  const current = apiProcess;
  apiProcess = undefined;
  if (current.exitCode === null) {
    const stopped = new Promise(resolve => current.once('exit', resolve));
    current.kill();
    await stopped;
  }
}
async function databaseCheck(sql, params = []) {
  const { Client } = require(path.join(backend, 'node_modules/pg'));
  const db = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 });
  await db.connect();
  try { return (await db.query(sql, params)).rows; } finally { await db.end(); }
}
async function restartBoth(label) {
  await stopApi();
  stopPostgres(`${label}-stop`);
  startPostgres(`${label}-start`);
  await startApi();
}
async function persistenceProbe() {
  Object.assign(process.env, env);
  const { Client } = require(path.join(backend, 'node_modules/pg'));
  const { crearCuentaPrueba, iniciarSesionPrueba, authHeaders } = require(path.join(backend, 'tests/helpers/auth-fixtures.cjs'));
  const { fechaLocal, sumarDias } = require(path.join(backend, 'dist/shared/utils/dates'));
  const db = new Client({ connectionString: databaseUrl });
  await db.connect();
  let admin, barber;
  try { admin = await crearCuentaPrueba(db, 'ADMIN'); barber = await crearCuentaPrueba(db, 'BARBER'); } finally { await db.end(); }
  const token = await iniciarSesionPrueba(admin);
  async function request(method, route, body, expected, extra = {}) {
    const response = await fetch(outcome.apiUrl + route, { method, headers: {
      ...authHeaders(extra.admin ? token : undefined), ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(extra.access ? { 'X-Appointment-Token': extra.access } : {}), ...(extra.key ? { 'Idempotency-Key': extra.key } : {}),
    }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, expected, `${method} ${route} estado esperado`);
    return (await response.json()).datos;
  }
  const service = await request('POST', '/api/services', { name: `Persistencia ${crypto.randomUUID()}`, price: '123.45', durationMin: 30 }, 201, { admin: true });
  const profile = await request('POST', '/api/barbers', { userId: barber.id, displayName: 'Persistencia local' }, 201, { admin: true });
  await request('PUT', `/api/barbers/${profile.id}/services`, { serviceIds: [service.id] }, 200, { admin: true });
  const schedule = await request('GET', `/api/barbers/${profile.id}/schedule`, undefined, 200, { admin: true });
  await request('PUT', `/api/barbers/${profile.id}/schedule`, { version: schedule.version, intervals: Array.from({ length: 7 }, (_, i) => ({ weekday: i + 1, start: '09:00', end: '18:00' })) }, 200, { admin: true });
  const query = `/api/appointments/availability?date=${sumarDias(fechaLocal(), 1)}&serviceIds=${service.id}&barberId=${profile.id}`;
  const quote = await request('GET', query, undefined, 200);
  assert.ok(quote.slots.length, 'Hay disponibilidad de pruebas');
  const startsAt = quote.slots[0].startsAt;
  const reservation = await request('POST', '/api/public/appointments', {
    serviceIds: [service.id], barberId: profile.id, quoteVersion: quote.quoteVersion, startsAt,
    clientName: 'Cliente ficticio persistencia', clientPhone: '+5491100000000',
  }, 201, { key: crypto.randomBytes(32).toString('base64url') });
  const access = { access: reservation.managementToken };
  const route = `/api/public/appointments/${reservation.appointment.id}`;
  assert.equal((await request('GET', route, undefined, 200, access)).status, 'RESERVED');
  assert.equal((await databaseCheck('SELECT status FROM appointments WHERE id=$1', [reservation.appointment.id]))[0].status, 'RESERVED');
  outcome.persistence.createdAndRead = true;
  await restartBoth('reserved-restart');
  const persisted = await request('GET', route, undefined, 200, access);
  assert.equal(persisted.id, reservation.appointment.id);
  assert.equal(persisted.status, 'RESERVED');
  assert.equal(persisted.totalPrice, '123.45');
  outcome.persistence.reservedAfterExpressAndPostgresRestart = true;
  await request('POST', route + '/cancel', undefined, 200, access);
  assert.equal((await databaseCheck('SELECT status FROM appointments WHERE id=$1', [persisted.id]))[0].status, 'CANCELLED');
  await restartBoth('cancelled-restart');
  assert.equal((await request('GET', route, undefined, 200, access)).status, 'CANCELLED');
  assert.equal((await databaseCheck('SELECT status FROM appointments WHERE id=$1', [persisted.id]))[0].status, 'CANCELLED');
  const available = await request('GET', query, undefined, 200);
  assert.ok(available.slots.some(slot => slot.startsAt === startsAt), 'Cancelación libera el horario');
  outcome.persistence.cancelledAfterExpressAndPostgresRestart = true;
  outcome.persistence.slotReleased = true;
  note('Reserva, consulta, cancelación y persistencia tras dos reinicios completos: OK');
}

async function main() {
  fs.mkdirSync(evidence, { recursive: true });
  for (const executable of ['initdb', 'pg_ctl', 'postgres']) assert.ok(fs.existsSync(path.join(pgBin, `${executable}.exe`)), `Falta PostgreSQL: ${executable}`);
  cluster = fs.mkdtempSync(path.join(temporaryRoot, 'barberos-2-isolated-'));
  fs.writeFileSync(path.join(cluster, 'owned-audit.marker'), 'BarberOS isolated integration');
  fs.writeFileSync(path.join(cluster, 'postgres.secret'), password);
  outcome.postgresPort = await freePort();
  const apiPort = await freePort();
  outcome.apiUrl = `http://127.0.0.1:${apiPort}`;
  databaseUrl = `postgresql://barberos_audit:${password}@127.0.0.1:${outcome.postgresPort}/barberos`;
  env = { ...process.env, NODE_ENV: 'development', DATABASE_URL: databaseUrl, DIRECT_DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret, JWT_ISSUER: 'barberos-local-audit', JWT_AUDIENCE: 'barberos-local-audit',
    PORT: String(apiPort), TRUST_PROXY_MODE: 'socket', TRUST_PROXY_CIDRS: '',
    AUTH_ALLOWED_ORIGINS: 'http://127.0.0.1:3001', BARBEROS_INTEGRATION: '1', BARBEROS_TEST_BASE_URL: outcome.apiUrl,
  };
  fs.writeFileSync(path.join(cluster, 'observe.cjs'), `const fs=require('node:fs'),M=require('node:module');const load=M._load;M._load=function(request,...args){if(/mysql2/i.test(request))fs.appendFileSync(${JSON.stringify(path.join(cluster, 'mysql-loads.txt'))},request+'\\n');return load.call(this,request,...args)};`);
  pg('initdb', ['-D', path.join(cluster, 'data'), '-U', 'barberos_audit', '--pwfile=' + path.join(cluster, 'postgres.secret'), '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C'], 'initdb');
  startPostgres('postgres-start');
  const { Client } = require(path.join(backend, 'node_modules/pg'));
  const administrationUrl = new URL(databaseUrl);
  administrationUrl.pathname = '/postgres';
  const db = new Client({ connectionString: administrationUrl.toString() });
  await db.connect();
  try {
    const actual = (await db.query('SHOW data_directory')).rows[0].data_directory;
    assert.equal(fs.realpathSync(actual).toLowerCase(), fs.realpathSync(path.join(cluster, 'data')).toLowerCase(), 'Solo el clúster recién creado');
    outcome.postgresTimeZone = (await db.query('SHOW TimeZone')).rows[0].TimeZone;
    await db.query('CREATE DATABASE barberos');
  } finally { await db.end(); }
  node(['node_modules/prisma/build/index.js', 'generate'], 'prisma-generate');
  node(['node_modules/prisma/build/index.js', 'migrate', 'deploy'], 'migrate');
  node(['--import', 'tsx', 'prisma/seed.ts'], 'roles');
  node(['node_modules/typescript/bin/tsc'], 'backend-build');
  node(['node_modules/typescript/bin/tsc', '--project', 'tsconfig.scripts.json'], 'backend-typecheck');
  if (process.env.BARBEROS_AUDIT_TRACE === '1') {
    await startApi();
    try { node([path.join(__dirname, 'trazar-zona.cjs')], 'timezone-trace'); }
    finally { await stopApi(); }
  }
  for (const suite of ['appointments', 'auth', 'barbers-schedules', 'services', 'timezones']) {
    await startApi();
    try {
      node(['--test', `tests/${suite}.integration.test.cjs`], `integration-${suite}`);
      outcome.suites.push({ suite, passed: true });
    } catch (error) { outcome.suites.push({ suite, passed: false, failure: clean(error.message) }); }
    finally { await stopApi(); }
  }
  await startApi();
  await persistenceProbe();
  outcome.mysql2RequiredByExpress = fs.existsSync(path.join(cluster, 'mysql-loads.txt'));
  outcome.success = outcome.suites.every(suite => suite.passed);
  if (!outcome.success) process.exitCode = 1;
}

main().catch(error => { outcome.failure = clean(error.message); process.exitCode = 1; note(outcome.failure); }).finally(async () => {
  try { await stopApi(); stopPostgres('postgres-final-stop'); } catch (error) { outcome.cleanupFailure = clean(error.message); pgStarted = true; process.exitCode = 1; }
  if (cluster) {
    if (fs.existsSync(path.join(cluster, 'express.log'))) write('express.txt', fs.readFileSync(path.join(cluster, 'express.log'), 'utf8'));
    if (fs.existsSync(path.join(cluster, 'postgres.log'))) write('postgres.txt', fs.readFileSync(path.join(cluster, 'postgres.log'), 'utf8'));
    const resolved = fs.realpathSync(cluster);
    // Borrado exclusivamente del directorio temporal creado por esta ejecución.
    const relative = path.relative(temporaryRoot, resolved);
    if (!pgStarted && relative && !relative.startsWith('..') && !path.isAbsolute(relative) && path.basename(resolved).startsWith('barberos-2-isolated-') && fs.existsSync(path.join(resolved, 'owned-audit.marker'))) {
      fs.rmSync(resolved, { recursive: true, force: false }); outcome.temporaryClusterRemoved = true;
    }
  }
  write('resultado.json', JSON.stringify(outcome, null, 2) + '\n');
  note(JSON.stringify(outcome, null, 2));
});
