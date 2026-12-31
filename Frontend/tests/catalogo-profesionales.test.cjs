/* eslint-disable @typescript-eslint/no-require-imports */
// Páginas y tarjetas reales, transporte simulado: no inicia Next ni consulta bases.
require("../../Backend/tests/helpers/register-typescript.cjs");
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { equipoPublico } = require("../src/config/negocio.ts");

let respuesta = { datos: [] };
const cargarBarberos = async () => respuesta;
const originalLoad = Module._load;
Module._load = function (request, parent, ...args) {
  if (request === "@/lib/datos-publicos") return { cargarBarberos, cargarServicios: async () => ({ datos: [] }) };
  if (request === "next/navigation") return { useRouter: () => ({ refresh() {} }) };
  if (request === "next/link") return { __esModule: true, default: ({ children, ...props }) => React.createElement("a", props, children) };
  if (request === "next/image") return { __esModule: true, default: props => React.createElement("img", props) };
  return originalLoad.call(this, request, parent, ...args);
};
after(() => { Module._load = originalLoad; });

const HomePage = require("../src/app/page.tsx").default;
const BarbersPage = require("../src/app/barberos/page.tsx").default;
const { BarberCard } = require("../src/components/barbers/BarberCard.tsx");
const perfil = (id, displayName) => ({ id, displayName, active: true, bio: null, servicios: [] });

test("Catálogo realmente vacío permanece vacío", () => {
  assert.deepEqual(equipoPublico([]), []);
});
test("Incluye profesionales nuevos aunque no exista ningún nombre demo", () => {
  const nuevos = [perfil("nuevo-1", "Ana"), perfil("nuevo-2", "Luis")];
  assert.deepEqual(equipoPublico(nuevos), nuevos);
});
test("Mantiene Facu/Mati/Gustavo/Gabriel y luego los nuevos en orden API, sin mutar", () => {
  const entrada = [perfil("n1", "Ana"), perfil("g", "Gabriel"), perfil("m", "Mati"), perfil("n2", "Luis"), perfil("f", " Facu "), perfil("gu", "GUSTAVO")];
  const original = [...entrada];
  const salida = equipoPublico(Object.freeze(entrada));
  assert.deepEqual(salida.map(p => p.id), ["f", "m", "gu", "g", "n1", "n2"]);
  assert.deepEqual(entrada, original);
  assert.equal(salida.find(p => p.id === "f"), entrada[4]);
});
test("Renombrar conserva el ID, servicios y vínculo de reserva del perfil", () => {
  const renombrado = { ...perfil("id-original", "Facundo"), servicios: [{ id: "servicio-original", name: "Corte" }] };
  assert.equal(equipoPublico([renombrado])[0], renombrado);
  const html = renderToStaticMarkup(React.createElement(BarberCard, { barber: renombrado, servicios: renombrado.servicios }));
  assert.match(html, /barbero=id-original/);
  assert.match(html, /Corte/);
});
test("Dos IDs distintos con el mismo nombre no se fusionan ni se descartan", () => {
  const perfiles = [perfil("facu-a", "Facu"), perfil("facu-b", "Facu"), perfil("otro-a", "Ana"), perfil("otro-b", "Ana")];
  assert.deepEqual(equipoPublico(perfiles).map(p => p.id), perfiles.map(p => p.id));
});
test("Iniciales reales y fondo estable por ID, incluso al renombrar", () => {
  const { colorAvatar } = require('../src/components/barbers/AvatarBarbero.tsx');
  for (const nombre of ['Facu', 'Mati', 'Gustavo', 'Gabriel', 'Ana Torres', 'Facundo']) {
    const html = renderToStaticMarkup(React.createElement(BarberCard, { barber: perfil("id", nombre), servicios: [] }));
    assert.ok(html.includes(colorAvatar('id')));
    assert.ok(html.includes(nombre === 'Ana Torres' ? '>AT<' : `>${nombre[0]}<`));
    assert.doesNotMatch(html, /<img/);
  }
});

for (const [nombre, Pagina] of [["Inicio", HomePage], ["Barberos", BarbersPage]]) {
  test(`${nombre}: renderiza nuevos, renombrados e IDs distintos y sus enlaces`, async () => {
    respuesta = { datos: [perfil("facu-a", "Facu"), perfil("facu-b", "Facu"), perfil("rename", "Facundo"), perfil("new", "Ana")] };
    const html = renderToStaticMarkup(await Pagina());
    for (const id of ["facu-a", "facu-b", "rename", "new"]) assert.ok(html.includes(`barbero=${id}`));
    assert.match(html, /barber-initials/);
    assert.doesNotMatch(html, /Todavía no hay barberos|Cuatro opciones|Cuatro nombres/);
  });
  test(`${nombre}: lista de solo nuevos no produce falso estado vacío`, async () => {
    respuesta = { datos: [perfil("new", "Ana")] };
    const html = renderToStaticMarkup(await Pagina());
    assert.match(html, /Reservar turno con Ana/);
    assert.doesNotMatch(html, /Todavía no hay barberos/);
  });
  test(`${nombre}: vacío real mantiene mensaje y no inventa profesionales`, async () => {
    respuesta = { datos: [] };
    const html = renderToStaticMarkup(await Pagina());
    assert.match(html, /Todavía no hay barberos disponibles/);
    assert.doesNotMatch(html, /public-barber-card/);
  });
  test(`${nombre}: error de API conserva mensaje y reintento sin falso vacío`, async () => {
    respuesta = { error: { message: "API simulada no disponible", detalles: [] } };
    const html = renderToStaticMarkup(await Pagina());
    assert.match(html, /No pudimos cargar los barberos/);
    assert.match(html, /API simulada no disponible/);
    assert.match(html, /Reintentar/);
    assert.doesNotMatch(html, /Todavía no hay barberos|public-barber-card/);
  });
}

for (const cantidad of [0, 1, 4, 25]) {
  test(`Barberos: cantidad dinámica ${cantidad}, biografía solo cuando existe`, async () => {
    respuesta = { datos: Array.from({ length: cantidad }, (_, i) => ({ ...perfil(`dynamic-${i}`, `Nombre ${i}`), bio: i === 0 ? 'Biografía de API' : null })) };
    const html = renderToStaticMarkup(await BarbersPage());
    assert.equal((html.match(/class="public-barber-card"/g) ?? []).length, cantidad);
    for (let i = 0; i < cantidad; i++) assert.ok(html.includes(`barbero=dynamic-${i}`));
    if (cantidad) assert.match(html, /Biografía de API/);
    assert.doesNotMatch(html, /Sin biografía/);
  });
}

test('Carta de precios respeta descripción API del combo y sus valores', () => {
  const { ServiceCard } = require('../src/components/services/ServiceCard.tsx');
  const html = renderToStaticMarkup(React.createElement(ServiceCard, { service: { id: 'combo-api', name: 'Combo completo', description: 'Texto real del catálogo', price: '17000.00', durationMin: 60 } }));
  assert.match(html, /Texto real del catálogo/);
  assert.match(html, /17\.000/);
  assert.match(html, /1 h/);
  assert.match(html, /servicio=combo-api/);
  assert.doesNotMatch(html, /Incluye corte, barba y cejas/);
});
