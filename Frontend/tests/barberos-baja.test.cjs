/* eslint-disable @typescript-eslint/no-require-imports */
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers/dom-sesion.cjs");
const { api } = require("../src/lib/api.ts");
const { BarberosPanel } = h.requireSource("components/panel/BarberosPanel.tsx");
const originalFetch = globalThis.fetch;
after(() => { h.restoreClock(); globalThis.fetch = originalFetch; });
let perfil, requests, error;
async function abrir() {
  perfil = { id: "barber-mock", userId: "user-mock", displayName: "MOCK", active: true };
  requests = []; error = null;
  h.api.panel.listarBarberos = async () => ({ datos: [{ ...perfil }], paginacion: { totalPaginas: 1 } });
  h.api.panel.desactivarBarbero = api.panel.desactivarBarbero;
  h.api.panel.editarBarbero = api.panel.editarBarbero;
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /\/api\/barbers\/barber-mock$/);
    requests.push(options.method);
    if (error) return Response.json({ error: { codigo: error.codigo, mensaje: error.codigo } }, { status: error.estado });
    if (options.method === "DELETE") { perfil.active = false; return new Response(null, { status: 204 }); }
    assert.equal(options.method, "PATCH"); assert.deepEqual(JSON.parse(options.body), { active: true });
    perfil.active = true; return Response.json({ datos: perfil });
  };
  await h.mount(BarberosPanel);
}
const click = nombre => h.action(() => h.props(h.button(nombre)).onClick());
test("ADMIN confirma baja, conserva histórico inactivo y puede reactivar", async () => {
  try {
    await abrir(); await click("Desactivar barbero"); assert.equal(requests.length, 0);
    assert.ok(h.find((n, p) => p.role === "group" && p["aria-label"] === "Confirmar desactivación de MOCK"));
    await click("Confirmar desactivación");
    assert.deepEqual(requests, ["DELETE"]); assert.equal(perfil.active, false);
    assert.ok(h.find(n => n.textContent === "Inactivo"));
    assert.ok(h.button("Activar barbero"));
    await h.change(h.input("estado-barberos"), "activos");
    assert.equal(h.find(n => n.nodeName === "article"), undefined);
    await h.change(h.input("estado-barberos"), "inactivos");
    await click("Activar barbero"); await click("Confirmar activación");
    assert.deepEqual(requests, ["DELETE", "PATCH"]); assert.equal(perfil.active, true);
    await h.change(h.input("estado-barberos"), "todos"); assert.ok(h.button("Desactivar barbero"));
  } finally { await h.unmount(); }
});
test("Volver cancela confirmación sin solicitud ni cambios", async () => {
  try {
    await abrir(); await click("Desactivar barbero"); await click("Volver");
    assert.deepEqual(requests, []); assert.equal(perfil.active, true);
    assert.equal(h.find((n, p) => p.role === "group"), undefined);
  } finally { await h.unmount(); }
});
for (const [estado, codigo] of [[409, "TURNOS_AFECTADOS"], [403, "SIN_PERMISOS"], [500, "ERROR_INTERNO"]]) {
  test(`Error ${estado} ${codigo} no muestra falsa baja`, async () => {
    try {
      await abrir(); error = { estado, codigo };
      await click("Desactivar barbero"); await click("Confirmar desactivación");
      assert.deepEqual(requests, ["DELETE"]); assert.equal(perfil.active, true);
      assert.ok(h.find(n => n.textContent === "Activo"));
      const esperado = require('../src/lib/mensajes-ux.ts').mensajeComprensible({ codigo, message: codigo });
      assert.ok(h.find(n => n.textContent === esperado));
      assert.equal(h.find(n => n.textContent.includes("desactivado. Ya no recibe")), undefined);
      if (estado === 409) assert.ok(h.find(n => n.textContent.includes("resolvé las reservas pendientes")));
    } finally { await h.unmount(); }
  });
}
test("Formulario abierto explica acción deshabilitada; cerrarlo la habilita", async () => {
  try {
    await abrir(); await click("Nuevo barbero");
    assert.equal(h.props(h.button("Desactivar barbero")).disabled, true);
    assert.ok(h.find(n => n.textContent.includes("cerrá primero el formulario abierto")));
    await click("Cerrar formulario"); assert.equal(h.props(h.button("Desactivar barbero")).disabled, false);
  } finally { await h.unmount(); }
});
