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
test("Conserva cada avatar conocido y el fallback existente para nuevos/renombrados", () => {
  for (const [nombre, avatar] of [["Facu", "facu"], ["Mati", "mati"], ["Gustavo", "gustavo"], ["Gabriel", "gabriel"], ["Ana", "barber-1"], ["Facundo", "barber-1"]]) {
    const html = renderToStaticMarkup(React.createElement(BarberCard, { barber: perfil("id", nombre), servicios: [] }));
    assert.ok(html.includes(`/avatars/${avatar}.svg`));
    assert.ok(html.includes(`Avatar ilustrado de ${nombre}`));
  }
});

for (const [nombre, Pagina] of [["Inicio", HomePage], ["Barberos", BarbersPage]]) {
  test(`${nombre}: renderiza nuevos, renombrados e IDs distintos y sus enlaces`, async () => {
    respuesta = { datos: [perfil("facu-a", "Facu"), perfil("facu-b", "Facu"), perfil("rename", "Facundo"), perfil("new", "Ana")] };
    const html = renderToStaticMarkup(await Pagina());
    for (const id of ["facu-a", "facu-b", "rename", "new"]) assert.ok(html.includes(`barbero=${id}`));
    assert.match(html, /Avatar ilustrado de Ana/);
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
