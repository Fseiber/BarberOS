/* eslint-disable @typescript-eslint/no-require-imports */
require('../../Backend/tests/helpers/register-typescript.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { EtiquetaEstado, ESTADOS_TURNO } = require('../src/components/ui/EtiquetaEstado.tsx');
const { mensajeComprensible, AVISO_ACCESO_PRIVADO } = require('../src/lib/mensajes-ux.ts');

test('Cada estado real se distingue mediante texto, símbolo y color', () => {
  assert.deepEqual(Object.keys(ESTADOS_TURNO).sort(), ['CANCELLED', 'COMPLETED', 'NO_SHOW', 'RESERVED']);
  const clases = new Set();
  for (const estado of Object.keys(ESTADOS_TURNO)) {
    const html = renderToStaticMarkup(React.createElement(EtiquetaEstado, { estado }));
    assert.ok(html.includes(ESTADOS_TURNO[estado].texto));
    assert.match(html, /aria-hidden="true"/);
    clases.add(ESTADOS_TURNO[estado].clase);
  }
  assert.equal(clases.size, 4);
});

test('Los mensajes de presentación conservan errores desconocidos y datos originales', () => {
  for (const codigo of ['AGENDA_DESACTUALIZADA', 'TURNOS_AFECTADOS', 'ESTADO_INVALIDO', 'SIN_PERMISOS']) {
    const error = Object.freeze({ codigo, estado: 409, message: 'Mensaje técnico' });
    assert.notEqual(mensajeComprensible(error), error.message);
    assert.equal(error.estado, 409);
  }
  assert.equal(mensajeComprensible({ codigo: 'NUEVO', message: 'Detalle útil' }), 'Detalle útil');
  assert.match(AVISO_ACCESO_PRIVADO, /solo en esta pestaña/);
  assert.match(AVISO_ACCESO_PRIVADO, /no recupera el acceso/);
});
