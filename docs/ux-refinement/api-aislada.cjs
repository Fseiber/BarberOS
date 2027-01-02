// Simulador explícito de revisión visual. Solo memoria y loopback, sin .env ni PostgreSQL.
// Ejecutar: node docs/ux-refinement/api-aislada.cjs. No es parte de la aplicación.
const http = require('node:http');
const stamp = new Date().toISOString();
const zone = 'America/Argentina/Buenos_Aires';
const services = [
  ['corte', 'Corte clásico', 'Un corte a tu medida.', '10000.00', 30],
  ['barba', 'Barba', 'Perfilado y cuidado de barba.', '6000.00', 20],
  ['cejas', 'Perfilado de cejas', null, '3000.00', 10],
  ['combo', 'Combo completo', 'Descripción enviada por la API de prueba.', '17000.00', 60],
].map(([id, name, description, price, durationMin]) => ({ id, name, description, price, durationMin, active: true, createdAt: stamp, updatedAt: stamp }));
const barbers = ['Ana Torres', 'Luis Díaz', 'Ana Torres', 'Profesional con nombre extenso'].map((displayName, i) => ({ id: `prof-${i}`, displayName, bio: i === 0 ? 'Atención personalizada y cuidado de cada detalle.' : null, active: true, userId: `user-${i}`, scheduleVersion: 1, createdAt: stamp, updatedAt: stamp }));
const records = new Map();
const replay = new Map();
let writes = 0;
const tomorrow = () => {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return new Date(Date.parse(`${date}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
};
const paged = datos => ({ datos, paginacion: { pagina: 1, limite: 100, total: datos.length, totalPaginas: 1 } });
const schedules = new Map();
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const route = url.pathname;
  const send = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
  const error = (status, codigo, mensaje) => send({ error: { codigo, mensaje } }, status);
  const role = req.headers.cookie?.match(/ux_role=(ADMIN|BARBER|CLIENT)/)?.[1];
  const user = r => ({ id: `ux-${r}`, name: 'Prueba', surname: 'Aislada', email: `${r.toLowerCase()}@example.invalid`, phone: null, enabled: true, roleId: r, role: { id: r, name: r } });
  let body = '';
  for await (const chunk of req) body += chunk;
  const data = body ? JSON.parse(body) : {};
  if (route === '/__review') return send({ writes, reservations: records.size, statuses: [...records.values()].map(r => r.status) });
  if (route === '/api/auth/login' || route === '/api/auth/register') {
    const r = route.endsWith('register') ? 'CLIENT' : data.email?.startsWith('barber') ? 'BARBER' : data.email?.startsWith('client') ? 'CLIENT' : 'ADMIN';
    res.setHeader('Set-Cookie', `ux_role=${r}; HttpOnly; SameSite=Lax; Path=/`);
    return send({ datos: { usuario: user(r), expiresIn: 3600 } });
  }
  if (route === '/api/auth/logout') { res.setHeader('Set-Cookie', 'ux_role=; Max-Age=0; Path=/'); res.writeHead(204); return res.end(); }
  if (route === '/api/auth/me') return role ? send({ datos: user(role), expiresAt: Date.now() + 3600000 }) : error(401, 'SESION_INVALIDA', 'Ingresá a tu cuenta.');
  if (route === '/api/services' && req.method === 'GET') return send(paged(services));
  if (route === '/api/barbers' && req.method === 'GET') return send(paged(barbers.filter(b => b.active)));
  if (/^\/api\/barbers\/[^/]+\/services$/.test(route)) return send({ datos: services });
  if (route === '/api/appointments/availability') {
    const chosen = services.filter(s => url.searchParams.get('serviceIds')?.split(',').includes(s.id));
    const date = url.searchParams.get('date');
    const duration = chosen.reduce((n, s) => n + s.durationMin, 0);
    const b = barbers.find(b => b.id === url.searchParams.get('barberId')) ?? barbers[0];
    return send({ datos: { date, timeZone: zone, quoteVersion: 'review-1', totalPrice: chosen.reduce((n, s) => n + Number(s.price), 0).toFixed(2), totalDurationMin: duration, services: chosen, slotStepMin: 15, considersAppointments: true,
      slots: date >= tomorrow() ? ['10:00', '16:00'].map(h => ({ startsAt: `${date}T${h}:00-03:00`, endsAt: new Date(Date.parse(`${date}T${h}:00-03:00`) + duration * 60000).toISOString(), barberId: b.id, barberName: b.displayName })) : [] } });
  }
  if (route === '/api/public/appointments' && req.method === 'POST') {
    const key = req.headers['idempotency-key'];
    if (replay.has(key)) return send({ datos: { ...replay.get(key), replayed: true } });
    writes++;
    const chosen = services.filter(s => data.serviceIds.includes(s.id));
    const duration = chosen.reduce((n, s) => n + s.durationMin, 0);
    const barber = barbers.find(b => b.id === data.barberId) ?? barbers[0];
    const appointment = { id: `review-${records.size + 1}`, clientName: data.clientName, clientPhone: '***5678', barber, startsAt: data.startsAt, endsAt: new Date(Date.parse(data.startsAt) + duration * 60000).toISOString(), status: 'RESERVED', totalPrice: chosen.reduce((n, s) => n + Number(s.price), 0).toFixed(2), totalDurationMin: duration, services: chosen.map((s, position) => ({ ...s, position, serviceId: s.id })), createdAt: stamp, cancelledAt: null };
    records.set(appointment.id, appointment);
    const result = { appointment, managementToken: 'review-only-token', managementExpiresAt: new Date(Date.parse(appointment.endsAt) + 86400000).toISOString(), replayed: false };
    replay.set(key, result); return send({ datos: result }, 201);
  }
  if (route.startsWith('/api/public/appointments/')) {
    if (req.headers['x-appointment-token'] !== 'review-only-token') return error(404, 'TURNO_NO_ENCONTRADO', 'Reserva no encontrada.');
    const record = records.get(route.split('/')[4]);
    if (!record) return error(404, 'TURNO_NO_ENCONTRADO', 'Reserva no encontrada.');
    if (route.endsWith('/cancel')) { writes++; record.status = 'CANCELLED'; record.cancelledAt = new Date().toISOString(); }
    return send({ datos: record });
  }
  if (!role) return error(401, 'SESION_INVALIDA', 'Ingresá a tu cuenta.');
  if (route === '/api/appointments' || route === '/api/appointments/me') {
    const date = tomorrow();
    const statuses = ['RESERVED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
    const turns = statuses.map((status, i) => ({ id: `agenda-${i}`, status, clientName: `Cliente de prueba ${i + 1}`, clientPhone: '+5491100000000', notes: null, barber: barbers[0], startsAt: `${date}T${10 + i}:00:00-03:00`, endsAt: `${date}T${10 + i}:30:00-03:00`, totalPrice: '10000.00', totalDurationMin: 30, services: [{ ...services[0], position: 0 }], createdAt: stamp, createdByUserId: null, cancelledAt: null }));
    return send(paged(turns.filter(t => (!url.searchParams.get('status') || t.status === url.searchParams.get('status')) && (!url.searchParams.get('from') || date >= url.searchParams.get('from')) && (!url.searchParams.get('to') || date <= url.searchParams.get('to')))));
  }
  if (role !== 'ADMIN') return error(403, 'SIN_PERMISOS', 'Acción no permitida.');
  if (route === '/api/barbers/admin') return send(paged(barbers));
  if (route === '/api/users') return send(paged([]));
  if (/^\/api\/barbers\/[^/]+\/schedule$/.test(route)) {
    const id = route.split('/')[3];
    if (req.method === 'PUT') { writes++; schedules.set(id, data.intervals); }
    return send({ datos: { barberId: id, version: 1, timeZone: zone, from: url.searchParams.get('from'), to: url.searchParams.get('to'), intervals: schedules.get(id) ?? [{ weekday: 1, start: '09:00', end: '13:00' }, { weekday: 1, start: '16:00', end: '21:00' }], blocks: [] } });
  }
  return error(405, 'REVISION_SIN_ESCRITURAS', 'Esta operación no está habilitada en el simulador de revisión.');
});
server.listen(3988, '127.0.0.1', () => console.log('API aislada en http://127.0.0.1:3988. Datos exclusivamente en memoria.'));
