/* eslint-disable @typescript-eslint/no-require-imports */
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const h = require('./helpers/dom-sesion.cjs');
const { React } = h;
const services = [
  { id: 'corte', name: 'Corte clásico', price: '10000.00', durationMin: 30 },
  { id: 'combo', name: 'Combo completo', price: '17000.00', durationMin: 60 },
];
const barbers = [{ id: 'prof-1', displayName: 'Profesional', servicios: services }];
const dates = ['2027-01-01', '2027-01-02'];
const originalLoad = Module._load;
// Se aísla la disponibilidad; selección, formulario, navegación y envío son reales.
Module._load = function (request, parent, ...args) {
  if (request === '@/hooks/useDisponibilidadSemana') return {
    useDisponibilidadSemana: (fechas, ids, barberId, fecha) => {
      const chosen = services.filter(s => ids.includes(s.id));
      const datos = fecha ? { timeZone: 'America/Argentina/Buenos_Aires', quoteVersion: 'q-1', totalPrice: chosen.reduce((n, s) => n + Number(s.price), 0).toFixed(2), totalDurationMin: chosen.reduce((n, s) => n + s.durationMin, 0), services: chosen,
        slots: [{ startsAt: `${fecha}T10:00:00-03:00`, barberId: barberId ?? 'prof-1', barberName: 'Profesional' }] } : null;
      return { datos, dias: {}, recargar() {}, consultando: false, proximaFecha: fechas[0] };
    },
  };
  return originalLoad.call(this, request, parent, ...args);
};
const { FormularioReserva } = h.requireSource('components/reservas/FormularioReserva.tsx');
Module._load = originalLoad;
globalThis.document.getElementById = id => h.find((n, p) => p.id === id);
const saved = new Map();
globalThis.sessionStorage.setItem = (k, v) => saved.set(k, v);
after(() => h.restoreClock());
let calls, fail, release;
async function open() {
  calls = []; fail = false; release = null; saved.clear();
  h.api.reservas = { crear: async (body, key) => {
    calls.push({ body, key });
    if (fail) throw new h.ErrorApi(0, 'SIN_CONEXION', 'Sin conexión');
    await new Promise(resolve => { release = resolve; });
    return { appointment: { id: 'reserva-mock' }, managementToken: 'privado-mock', managementExpiresAt: '2027-01-03T13:00:00Z' };
  } };
  await h.mount(() => React.createElement(FormularioReserva, { servicios: services, barberos: barbers, fechas: dates }));
}
const click = text => h.action(() => h.props(h.button(text)).onClick({ preventDefault() {} }));
const field = (type, name) => h.find((n, p) => n.nodeName === 'input' && p.type === type && (!name || p.name === name));
async function nextToData() {
  await h.change(field('checkbox'), 'on');
  await click('Siguiente →');
  await click('Siguiente →');
  await h.change(field('radio', 'fecha'), 'on');
  await click('Siguiente →');
  await h.change(field('radio', 'horario'), 'on');
  await click('Siguiente →');
}
const submit = () => h.action(() => h.props(h.find(n => n.nodeName === 'form')).onSubmit({ preventDefault() {} }));

test('Servicios, precio, duración, navegación y borrador sobreviven al resumen desplegable', async () => {
  try {
    await open(); await nextToData();
    assert.equal(h.props(h.find(n => n.nodeName === 'form'))['data-booking-step'], 5);
    await h.change(h.input('campo-nombre'), 'Cliente de prueba');
    await click('← Anterior'); await click('Siguiente →');
    assert.equal(h.props(h.input('campo-nombre')).value, 'Cliente de prueba');
    assert.equal(h.props(field('checkbox')).checked, true);
    assert.ok(h.find(n => n.textContent.includes('10.000') && n.textContent.includes('30 min')));
    const nodes = [];
    // El DOM mínimo expone un botón submit; el resumen es solo lectura.
    h.find((n, p) => { if (n.nodeName === 'button' && p.type === 'submit') nodes.push(n); return false; });
    assert.equal(nodes.length, 1);
    assert.ok(h.find((n, p) => n.nodeName === 'aside' && p.tabIndex === 0 && p['aria-labelledby'] === 'seleccion-movil-titulo'));
  } finally { await h.unmount(); }
});

test('Reintento conserva clave idempotente, doble submit no duplica y guarda acceso solo tras éxito', async () => {
  try {
    await open(); await nextToData();
    await h.change(h.input('campo-nombre'), 'Cliente de prueba');
    await h.change(h.input('campo-telefono'), '+5491112345678');
    fail = true; await submit();
    assert.equal(calls.length, 1); assert.equal(saved.size, 0);
    fail = false; await submit(); await submit();
    assert.equal(calls.length, 2);
    assert.equal(calls[0].key, calls[1].key);
    assert.deepEqual(calls[0].body.serviceIds, ['corte']);
    assert.equal(calls[0].body.clientPhone, '+5491112345678');
    await h.action(() => release());
    assert.equal(saved.size, 1);
    assert.ok(h.current().redirects.includes('/reserva/reserva-mock?nueva=1'));
  } finally { await h.unmount(); }
});
