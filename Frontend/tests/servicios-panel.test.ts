import test from "node:test";
import assert from "node:assert/strict";
import { api, ErrorApi } from "../src/lib/api";
import { advertirRenombre, buscarServicios, consultarServiciosActivos, consultarServiciosInactivos, validarServicio } from "../src/lib/servicios-panel";
import { permisosPanel } from "../src/lib/permisos-panel";
import type { Servicio } from "../src/types/api";

const campos = { name: "Servicio simulado", description: "", price: "17000.00", durationMin: "60" };

test("Precio exacto como texto y descripción opcional", () => {
  const resultado = validarServicio({ ...campos, price: "99999999,99" });
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.datos.price, "99999999.99");
  assert.equal(resultado.datos.description, null);
  assert.equal(validarServicio({ ...campos, price: "0" }).datos.price, "0");
});

test("Requisitos compatibles: nombre, descripción, precio y duración", () => {
  for (const name of [" ", "a".repeat(101), "a\0b"]) assert.ok(validarServicio({ ...campos, name }).errores.name);
  for (const price of ["-1", "1.001", "100000000", "1e3", "10.000", "NaN", ""]) assert.ok(validarServicio({ ...campos, price }).errores.price);
  for (const durationMin of ["0", "-1", "1.5", "", "1e2", "2147483648"]) assert.ok(validarServicio({ ...campos, durationMin }).errores.durationMin);
  assert.ok(validarServicio({ ...campos, description: "a".repeat(501) }).errores.description);
});

test("Advertencia de nombres sensibles sin IDs fijos ni clasificar servicios nuevos", () => {
  for (const nombre of ["Corte clásico", " Barba ", "Perfilado de cejas", "COMBO COMPLETO"]) assert.ok(advertirRenombre(nombre, "Nuevo nombre"));
  assert.equal(advertirRenombre("Combo completo", "Combo completo"), false);
  assert.equal(advertirRenombre("Otro servicio", "Otro servicio editado"), false);
});

test("Búsqueda normaliza acentos, mayúsculas y espacios", () => {
  const catalogo = [{ name: "Corte clásico" }, { name: "Barba" }] as Servicio[];
  assert.equal(buscarServicios(catalogo, " CLASICO ").length, 1);
  assert.equal(buscarServicios(catalogo, "no existe").length, 0);
  assert.equal(permisosPanel("BARBER").esAdmin, false);
  assert.ok(!permisosPanel("ADMIN").pendientes.includes("Servicios"));
});

test("Listado recorre páginas sin enviar filtros inexistentes", async (t) => {
  const urls: URL[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const parsed = new URL(url); urls.push(parsed);
    return Response.json({ datos: [{ id: parsed.searchParams.get("pagina") }], paginacion: { totalPaginas: 2 } });
  });
  assert.equal((await consultarServiciosActivos(new AbortController().signal)).length, 2);
  assert.equal(urls.length, 2);
  assert.equal(urls[0].pathname, "/api/services");
  assert.deepEqual([...urls[0].searchParams.keys()].sort(), ["limite", "pagina"]);
});

test("Crear, editar y desactivar usan los contratos reales y Bearer (solo simulación)", async (t) => {
  const llamadas: { metodo: string; cuerpo: unknown; auth: string | undefined; url: string }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, opciones: RequestInit) => {
    const headers = opciones.headers as Record<string, string>;
    llamadas.push({ url: new URL(url).pathname, metodo: opciones.method!, cuerpo: opciones.body ? JSON.parse(opciones.body as string) : undefined, auth: headers.Authorization });
    return opciones.method === "DELETE" ? new Response(null, { status: 204 }) : Response.json({ datos: { id: "servicio-simulado" } }, { status: opciones.method === "POST" ? 201 : 200 });
  });
  const datos = validarServicio(campos).datos;
  await api.panel.crearServicio("token-simulado", datos);
  await api.panel.editarServicio("token-simulado", "servicio-simulado", datos);
  await api.panel.desactivarServicio("token-simulado", "servicio-simulado");
  assert.deepEqual(llamadas.map((x) => x.metodo), ["POST", "PATCH", "DELETE"]);
  assert.ok(llamadas.every((x) => x.auth === "Bearer token-simulado"));
  assert.equal((llamadas[0].cuerpo as { price: string }).price, "17000.00");
  assert.equal(llamadas[2].cuerpo, undefined);
  assert.equal(llamadas[1].url, "/api/services/servicio-simulado");
});

test("Inactivos usan estado=inactivos con Bearer y activar es PATCH /activar (solo simulación)", async (t) => {
  const llamadas: { url: URL; metodo: string; auth: string | undefined; cuerpo: unknown }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, opciones: RequestInit) => {
    const headers = opciones.headers as Record<string, string>;
    llamadas.push({ url: new URL(url), metodo: opciones.method ?? "GET", auth: headers.Authorization, cuerpo: opciones.body });
    return opciones.method === "PATCH" ? Response.json({ datos: { id: "s", active: true } })
      : Response.json({ datos: [{ id: "s", active: false }], paginacion: { totalPaginas: 1 } });
  });
  assert.equal((await consultarServiciosInactivos("token-simulado", new AbortController().signal)).length, 1);
  assert.equal(llamadas[0].url.searchParams.get("estado"), "inactivos");
  assert.equal(llamadas[0].auth, "Bearer token-simulado");
  assert.equal((await api.panel.activarServicio("token-simulado", "s")).active, true);
  assert.equal(llamadas[1].metodo, "PATCH");
  assert.equal(llamadas[1].url.pathname, "/api/services/s/activar");
  assert.equal(llamadas[1].cuerpo, undefined);
  await consultarServiciosActivos(new AbortController().signal);
  assert.equal(llamadas[2].url.searchParams.has("estado"), false);
  assert.equal(llamadas[2].auth, undefined);
});

test("BARBER: 403 al listar inactivos se propaga", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ error: { codigo: "SIN_PERMISOS", mensaje: "Simulado" } }, { status: 403 }));
  await assert.rejects(consultarServiciosInactivos("t", new AbortController().signal), (e: unknown) => e instanceof ErrorApi && e.estado === 403);
});

for (const estado of [400, 401, 403, 409, 500]) {
  test("Propaga error HTTP " + estado + " sin reintentar una escritura", async (t) => {
    let llamadas = 0;
    t.mock.method(globalThis, "fetch", async () => {
      llamadas++;
      return Response.json({ error: { codigo: "PRUEBA", mensaje: "Fallo simulado" } }, { status: estado });
    });
    await assert.rejects(api.panel.crearServicio("simulado", validarServicio(campos).datos),
      (error: unknown) => error instanceof ErrorApi && error.estado === estado);
    assert.equal(llamadas, 1);
  });
}
