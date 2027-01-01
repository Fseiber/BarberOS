/* eslint-disable @typescript-eslint/no-require-imports */
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/dom-sesion.cjs');
const { React } = h;
const { CampoPassword } = h.requireSource('components/ui/CampoPassword.tsx');
const { Agenda } = h.requireSource('components/panel/Agenda.tsx');
after(() => h.restoreClock());

test('Mostrar y ocultar contraseña conserva input, valor, autocomplete y validaciones sin enviar', async () => {
  let submits = 0;
  function Form() {
    const [value, setValue] = React.useState('Contraseña de prueba');
    return React.createElement('form', { onSubmit: () => { submits++; } }, React.createElement(CampoPassword, {
      etiqueta: 'Contraseña', name: 'password', value, onChange: e => setValue(e.target.value),
      autoComplete: 'new-password', minLength: 12, maxLength: 72, required: true,
    }));
  }
  try {
    await h.mount(Form);
    const input = h.find(n => n.nodeName === 'input');
    for (const [button, type] of [['Mostrar', 'text'], ['Ocultar', 'password']]) {
      const control = h.button(button);
      assert.equal(h.props(control).type, 'button');
      assert.equal(h.props(control)['aria-controls'], h.props(input).id);
      await h.action(() => h.props(control).onClick());
      assert.equal(h.find(n => n.nodeName === 'input'), input);
      assert.equal(h.props(input).type, type);
      assert.equal(h.props(input).value, 'Contraseña de prueba');
      assert.equal(h.props(input).name, 'password');
      assert.equal(h.props(input).autoComplete, 'new-password');
      assert.equal(h.props(input).minLength, 12);
      assert.equal(h.props(input).maxLength, 72);
      assert.equal(h.props(input).required, true);
    }
    assert.equal(submits, 0);
  } finally { await h.unmount(); }
});

test('BARBER prioriza próximo turno sin consultas ni controles ADMIN', async () => {
  let adminCalls = 0;
  const starts = new Date(Date.now() + 86400000).toISOString();
  const turn = { id: 'own-1', status: 'RESERVED', startsAt: starts, endsAt: new Date(Date.parse(starts) + 1800000).toISOString(), clientName: 'Cliente propio', clientPhone: 'privado', barber: { id: 'own', displayName: 'Barbero propio' }, services: [{ name: 'Servicio propio' }] };
  h.api.panel.agendaPropia = async () => ({ datos: [turn], paginacion: { totalPaginas: 1 } });
  h.api.panel.listarTurnos = async () => { adminCalls++; throw Error('No ADMIN'); };
  h.api.panel.listarBarberos = async () => { adminCalls++; throw Error('No ADMIN'); };
  h.user.role.name = 'BARBER';
  try {
    await h.mount(Agenda);
    assert.equal(adminCalls, 0);
    assert.ok(h.find(n => n.textContent === 'Tu próximo turno'));
    assert.ok(h.find(n => n.textContent === 'Cliente propio'));
    assert.ok(h.button('Ver ese día'));
    assert.equal(h.find(n => n.nodeName === 'button' && n.textContent === 'Nuevo turno'), undefined);
  } finally { await h.unmount(); h.user.role.name = 'ADMIN'; }
});
