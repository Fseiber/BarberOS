/* eslint-disable @typescript-eslint/no-require-imports */
// node --test tests/sesion-formularios.test.cjs (sin servidor, red ni PostgreSQL).
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers/dom-sesion.cjs");
const { HorariosPanel } = h.requireSource("components/panel/HorariosPanel.tsx");
const { BarberosPanel } = h.requireSource("components/panel/BarberosPanel.tsx");
const { ServiciosPanel } = h.requireSource("components/panel/ServiciosPanel.tsx");
after(h.restoreClock);

async function revalidarSinDesmontar() {
  const antes = h.current();
  await h.focus();
  assert.equal(h.current().calls, antes.calls + 1);
  // Los focos repetidos no abren peticiones concurrentes ni reinician el plazo.
  await h.focus();
  await h.focus();
  assert.equal(h.current().calls, antes.calls + 1);
  assert.equal(h.current().unmounts, 0);
  assert.ok(h.find(n => n.nodeName === "main"));
  await h.respond();
  assert.equal(h.current().mounts, 1);
  assert.equal(h.current().unmounts, 0);
  assert.equal(h.current().writes, antes.writes);
}

test("Horarios conserva selección y edición 09:00 → 09:15 tras focos repetidos", async () => {
  try {
    await h.mount(HorariosPanel);
    await h.change(h.find(n => n.nodeName === "select"), "audit-barber");
    await h.change(h.find((n, p) => p["aria-label"] === "Lunes: inicio"), "09:15");
    for (let i = 0; i < 3; i++) {
      await revalidarSinDesmontar();
      assert.equal(h.props(h.find(n => n.nodeName === "select")).value, "audit-barber");
      assert.equal(h.props(h.find((n, p) => p["aria-label"] === "Lunes: inicio")).value, "09:15");
      assert.equal(h.props(h.button("Guardar horario")).disabled, false);
    }
  } finally { await h.unmount(); }
});

for (const [nombre, Panel, abrir, campo] of [
  ["Barberos", BarberosPanel, "Nuevo barbero", "barbero-nombre-nuevo"],
  ["Servicios", ServiciosPanel, "Nuevo servicio", "servicio-name"],
]) {
  test(`${nombre} conserva formulario y nombre sin guardar`, async () => {
    try {
      await h.mount(Panel);
      await h.action(() => h.props(h.button(abrir)).onClick());
      await h.change(h.input(campo), "Borrador MOCK");
      for (let i = 0; i < 3; i++) {
        await revalidarSinDesmontar();
        assert.equal(h.props(h.input(campo)).value, "Borrador MOCK");
      }
    } finally { await h.unmount(); }
  });
}

test("401 retira panel y redirige al login por expiración", async () => {
  try {
    await h.mount(ServiciosPanel);
    await h.focus();
    await h.action(() => h.current().pending.shift().reject(new h.ErrorApi(401, "SESION_INVALIDA", "Expirada")));
    assert.ok(h.current().redirects.includes("/panel/login?motivo=expirada"));
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
  } finally { await h.unmount(); }
});

for (const [nombre, usuario] of [
  ["otro usuario ADMIN", { ...h.user, id: "otro-admin" }],
  ["rol BARBER", { ...h.user, role: { name: "BARBER" } }],
  ["rol CLIENT", { ...h.user, role: { name: "CLIENT" } }],
]) {
  test(`Revalidar con ${nombre} descarta el borrador anterior`, async () => {
    try {
      await h.mount(ServiciosPanel);
      await h.action(() => h.props(h.button("Nuevo servicio")).onClick());
      await h.change(h.input("servicio-name"), "No compartir entre identidades");
      await h.focus();
      await h.respond({ datos: usuario, expiresAt: Date.now() + 3600000 });
      assert.equal(h.find((n, p) => p.id === "servicio-name"), undefined);
      assert.equal(h.current().unmounts, 1);
      if (usuario.role.name === "CLIENT") assert.ok(h.current().redirects.includes("/cuenta"));
      if (usuario.role.name === "BARBER") assert.equal(h.find(n => n.nodeName === "button" && n.textContent === "Nuevo servicio"), undefined);
    } finally { await h.unmount(); }
  });
}

test("Error de red retira la identidad anterior; reintento requiere respuesta válida", async () => {
  try {
    await h.mount(ServiciosPanel);
    await h.focus();
    await h.action(() => h.current().pending.shift().reject(new TypeError("Red MOCK interrumpida")));
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    await h.focus();
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    await h.respond();
    assert.ok(h.find(n => n.nodeName === "main"));
  } finally { await h.unmount(); }
});

test("Petición colgada tiene plazo de 15 s y no acepta respuesta tardía", async () => {
  try {
    await h.mount(ServiciosPanel);
    await h.focus();
    await h.advance(15000);
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    assert.equal(h.current().pending[0].signal.aborted, true);
    await h.respond();
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
  } finally { await h.unmount(); }
});

test("Expiración sigue vigente durante revalidación; respuesta tardía no restaura panel", async () => {
  try {
    await h.mount(ServiciosPanel);
    await h.focus();
    await h.respond({ datos: h.user, expiresAt: Date.now() + 1000 });
    await h.focus();
    await h.advance(1000);
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    assert.ok(h.current().redirects.includes("/panel/login?motivo=expirada"));
    await h.respond();
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
  } finally { await h.unmount(); }
});

test("Una respuesta ya expirada no vuelve a conceder acceso", async () => {
  try {
    await h.mount(ServiciosPanel);
    await h.focus();
    await h.respond({ datos: h.user, expiresAt: Date.now() - 1 });
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    assert.ok(h.current().redirects.includes("/panel/login?motivo=expirada"));
  } finally { await h.unmount(); }
});

test("La sesión expira sin eventos de foco ni actividad del usuario", async () => {
  try {
    await h.mount(ServiciosPanel);
    await h.focus();
    await h.respond({ datos: h.user, expiresAt: Date.now() + 1000 });
    const antes = h.current().calls;
    await h.advance(1000);
    assert.equal(h.current().calls, antes);
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    assert.ok(h.current().redirects.includes("/panel/login?motivo=expirada"));
  } finally { await h.unmount(); }
});

for (const estado of [403, 503]) {
  test(`HTTP ${estado} de sesión no conserva permisos anteriores`, async () => {
    try {
      await h.mount(ServiciosPanel);
      await h.focus();
      await h.action(() => h.current().pending.shift().reject(new h.ErrorApi(estado, "MOCK", "Sin verificación")));
      assert.equal(h.find(n => n.nodeName === "main"), undefined);
      assert.equal(h.find(n => n.nodeName === "button" && n.textContent === "Nuevo servicio"), undefined);
    } finally { await h.unmount(); }
  });
}

test("Logout oculta inmediatamente, aborta revalidación y no restaura sesión por foco", async () => {
  try {
    await h.mount(ServiciosPanel);
    await h.focus();
    const antes = h.current();
    await h.action(() => h.props(h.button("Salir MOCK")).onClick());
    assert.equal(h.current().writes, antes.writes + 1);
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    assert.equal(h.current().pending[0].signal.aborted, true);
    await h.focus();
    assert.equal(h.current().calls, antes.calls);
    await h.respond();
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    assert.ok(h.current().redirects.includes("/panel/login"));
  } finally { await h.unmount(); }
});

test("Logout fallido requiere verificar otra vez; nunca reutiliza identidad anterior", async () => {
  try {
    await h.mount(ServiciosPanel);
    h.setLogout(async () => { throw new TypeError("Sin red MOCK"); });
    await h.action(() => h.props(h.button("Salir MOCK")).onClick());
    assert.equal(h.find(n => n.nodeName === "main"), undefined);
    await h.respond();
    assert.ok(h.find(n => n.nodeName === "main"));
  } finally { await h.unmount(); }
});
