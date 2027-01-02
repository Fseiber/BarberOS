/* eslint-disable @typescript-eslint/no-require-imports */
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers/dom-sesion.cjs");
const { api } = require("../src/lib/api.ts");
const { normalizarHoraSemanal } = require("../src/lib/horarios-panel.ts");
const { esquemaSemana } = require("../../Backend/src/modules/schedules/schedules.schemas.ts");
const { HorariosPanel } = h.requireSource("components/panel/HorariosPanel.tsx");
const originalFetch = globalThis.fetch;
const originalAgenda = h.api.panel.agendaBarbero;
after(() => { h.restoreClock(); globalThis.fetch = originalFetch; h.api.panel.agendaBarbero = originalAgenda; });
let agenda, requests, errorHttp, lecturas;
const campo = lado => h.find((n, p) => p["aria-label"] === `Lunes: ${lado}`);
async function abrir(intervals = [{ weekday: 1, start: "09:00", end: "13:00" }]) {
  agenda = { version: 7, from: "2026-12-16", to: "2027-01-15", timeZone: "America/Argentina/Buenos_Aires", intervals, blocks: [] };
  requests = []; errorHttp = null; lecturas = 0;
  h.api.panel.agendaBarbero = async () => { lecturas++; return structuredClone(agenda); };
  h.api.panel.guardarSemana = api.panel.guardarSemana;
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /\/api\/barbers\/audit-barber\/schedule$/);
    assert.equal(options.method, "PUT");
    const body = JSON.parse(options.body);
    requests.push(body);
    if (errorHttp) return Response.json({ error: errorHttp }, { status: errorHttp.status });
    // El esquema real de backend sigue exigiendo HH:mm; la persistencia es solo memoria.
    esquemaSemana.parse(body);
    assert.equal(body.version, agenda.version);
    agenda = { ...agenda, intervals: body.intervals, version: agenda.version + 1 };
    return Response.json({ datos: agenda });
  };
  await h.mount(HorariosPanel);
  await h.change(h.find(n => n.nodeName === "select"), "audit-barber");
}
async function guardar() { await h.action(() => h.props(h.button("Guardar horario")).onClick()); }
async function blur(lado) {
  const input = campo(lado);
  await h.action(() => h.props(input).onBlur({ target: { value: h.props(input).value } }));
}

test("Android: vaciar fin, teclear 1430 carácter por carácter, blur, PUT 14:30 y recargar", async () => {
  try {
    await abrir();
    assert.equal(h.props(campo("fin")).inputMode, "numeric");
    for (const valor of ["", "1", "14", "143", "1430"]) {
      await h.change(campo("fin"), valor);
      assert.equal(h.props(campo("fin")).value, valor);
      assert.equal(requests.length, 0);
    }
    await blur("fin");
    assert.equal(h.props(campo("fin")).value, "14:30");
    await guardar();
    assert.deepEqual(requests[0], { version: 7, intervals: [{ weekday: 1, start: "09:00", end: "14:30" }] });
    assert.equal(lecturas, 2);
    assert.equal(h.props(campo("fin")).value, "14:30");
    assert.equal(h.props(h.button("Guardar horario")).disabled, true);
    // Otra carga del componente lee el valor guardado en el transporte simulado.
    await h.unmount();
    await h.mount(HorariosPanel);
    await h.change(h.find(n => n.nodeName === "select"), "audit-barber");
    assert.equal(h.props(campo("fin")).value, "14:30");
  } finally { await h.unmount(); }
});

test("Guardar sin blur normaliza inicio 0900 y fin 1800 en el cuerpo HTTP", async () => {
  try {
    await abrir();
    await h.change(campo("inicio"), "0900"); await h.change(campo("fin"), "1800");
    await guardar();
    assert.deepEqual(requests[0].intervals, [{ weekday: 1, start: "09:00", end: "18:00" }]);
  } finally { await h.unmount(); }
});

test("HH:mm manual, pegado, borrado parcial y edición intermedia no se reformatean en onChange", async () => {
  try {
    await abrir();
    for (const valor of ["14:30", "1430", "14:3", "14:", "", "09:45", "0945", "0915"]) {
      await h.change(campo("inicio"), valor);
      assert.equal(h.props(campo("inicio")).value, valor);
    }
    await blur("inicio");
    assert.equal(h.props(campo("inicio")).value, "09:15");
    await h.change(campo("fin"), "14:30"); await guardar();
    assert.equal(requests[0].intervals[0].end, "14:30");
  } finally { await h.unmount(); }
});

for (const fin of ["2400", "24:00"]) {
  test(`Fin ${fin} se envía como 24:00`, async () => {
    try {
      await abrir(); await h.change(campo("fin"), fin); await guardar();
      assert.equal(requests[0].intervals[0].end, "24:00");
    } finally { await h.unmount(); }
  });
}

for (const [lado, valor] of [
  ["inicio", "2400"], ["inicio", "24:00"], ["fin", "24:01"], ["fin", "2460"],
  ["fin", "2500"], ["inicio", "1460"], ["fin", "14:60"], ["fin", "25:00"],
  ["fin", ""], ["inicio", "9"], ["fin", "143"], ["fin", "14.30"], ["fin", "140000"],
]) {
  test(`Entrada inválida ${lado} ${JSON.stringify(valor)} se conserva y no genera PUT`, async () => {
    try {
      await abrir(); await h.change(campo(lado), valor); await blur(lado);
      assert.equal(h.props(campo(lado)).value, valor);
      await guardar(); assert.equal(requests.length, 0);
      assert.equal(h.props(campo(lado)).value, valor);
      assert.ok(h.find(n => n.textContent.includes("Ingresá una hora válida con cuatro dígitos")));
    } finally { await h.unmount(); }
  });
}

for (const inicio of ["1300", "1400"]) {
  test(`Inicio ${inicio} igual/posterior al fin no permite guardar`, async () => {
    try {
      await abrir(); await h.change(campo("inicio"), inicio); await guardar();
      assert.equal(requests.length, 0);
      assert.ok(h.find(n => n.textContent.includes("El inicio debe ser anterior al fin")));
    } finally { await h.unmount(); }
  });
}

test("Normalizar no permite superponer una jornada partida", async () => {
  try {
    await abrir([{ weekday: 1, start: "09:00", end: "13:00" }, { weekday: 1, start: "16:00", end: "21:00" }]);
    await h.change(campo("fin"), "1630"); await guardar();
    assert.equal(requests.length, 0);
    assert.ok(h.find(n => n.textContent.includes("Se superpone")));
  } finally { await h.unmount(); }
});

for (const [status, codigo] of [[400, "DATOS_INVALIDOS"], [409, "TURNOS_AFECTADOS"], [409, "AGENDA_DESACTUALIZADA"]]) {
  test(`HTTP ${status} ${codigo} mantiene mensaje/conflicto sin reintentar PUT`, async () => {
    try {
      await abrir(); errorHttp = { status, codigo, mensaje: codigo };
      await h.change(campo("fin"), "1430"); await guardar();
      assert.equal(requests.length, 1);
      assert.equal(agenda.version, 7);
      assert.equal(h.props(campo("fin")).value, "14:30");
      const esperado = require('../src/lib/mensajes-ux.ts').mensajeComprensible({ codigo, message: codigo });
      assert.ok(h.find(n => n.textContent.includes(esperado)));
      if (codigo === "AGENDA_DESACTUALIZADA") assert.equal(h.props(h.button("Guardar horario")).disabled, true);
    } finally { await h.unmount(); }
  });
}

test("Revalidar sesión conserva el borrador numérico incompleto sin escrituras", async () => {
  try {
    await abrir(); await h.change(campo("fin"), "143");
    await h.focus(); assert.equal(h.props(campo("fin")).value, "143");
    await h.respond(); assert.equal(h.props(campo("fin")).value, "143");
    assert.equal(h.current().unmounts, 0); assert.equal(requests.length, 0);
  } finally { await h.unmount(); }
});

test("Normalización cubre medianoche, última hora y no completa entradas parciales", () => {
  for (const [valor, lado, esperado] of [["0000", "start", "00:00"], ["2359", "start", "23:59"], ["090", "start", "090"], ["24:01", "end", "24:01"]]) {
    assert.equal(normalizarHoraSemanal(valor, lado), esperado);
  }
});
