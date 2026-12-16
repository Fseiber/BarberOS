import test from "node:test";
import assert from "node:assert/strict";
import { api, ErrorApi } from "../src/lib/api";
import { cambiosBarbero, consultarBarberosAdmin, filtrarBarberos, usuariosSinPerfil, validarBarbero, validarCuentaBarbero } from "../src/lib/barberos-panel";
import { construirBloqueo, desfaseZona, intervalosParaGuardar, semanaModificada, validarSemana, type FilaIntervalo } from "../src/lib/horarios-panel";
import { permisosPanel } from "../src/lib/permisos-panel";
import type { BarberoAdmin, UsuarioAdmin } from "../src/types/api";

const fila = (weekday: number, start: string, end: string, clave = `${weekday}${start}`): FilaIntervalo => ({ weekday, start, end, clave });

test("Varios intervalos por día y bordes que se tocan son válidos", () => {
  const semana = [fila(1, "09:00", "13:00"), fila(1, "16:00", "21:00"), fila(2, "13:00", "16:00", "a"), fila(2, "09:00", "13:00", "b"), fila(6, "20:00", "24:00")];
  assert.equal(validarSemana(semana).valido, true);
  assert.deepEqual(intervalosParaGuardar(semana).slice(0, 4), [
    { weekday: 1, start: "09:00", end: "13:00" }, { weekday: 1, start: "16:00", end: "21:00" },
    { weekday: 2, start: "09:00", end: "13:00" }, { weekday: 2, start: "13:00", end: "16:00" },
  ]);
});

test("Rechaza superposición, inicio >= fin y formatos inválidos", () => {
  const r = validarSemana([fila(1, "09:00", "13:00", "a"), fila(1, "12:00", "15:00", "b"), fila(3, "10:00", "10:00", "c"),
    fila(4, "9:00", "12:00", "d"), fila(5, "24:00", "24:00", "e"), fila(5, "08:00", "25:00", "f"), fila(1, "13:00", "14:00", "g")]);
  assert.equal(r.valido, false);
  assert.match(r.errores.b!, /superpone/u);
  for (const clave of ["c", "d", "e", "f"]) assert.ok(r.errores[clave], clave);
  assert.equal(r.errores.a, undefined);
  assert.ok(r.errores.g, "13:00–14:00 se superpone con 12:00–15:00");
  assert.equal(validarSemana(Array.from({ length: 57 }, (_, i) => fila(1 + (i % 7), "09:00", "10:00", String(i)))).generales.length, 1);
});

test("Detecta cambios en la semana sin importar el orden", () => {
  const original = [{ weekday: 1, start: "09:00", end: "13:00" }, { weekday: 1, start: "16:00", end: "21:00" }];
  assert.equal(semanaModificada(original, [fila(1, "16:00", "21:00"), fila(1, "09:00", "13:00")]), false);
  assert.equal(semanaModificada(original, [fila(1, "09:00", "13:00")]), true);
});

test("Bloqueos: día único, rango con zona horaria, franja y límites", () => {
  const base = { kind: "TIME_OFF" as const, reason: "  " };
  assert.deepEqual(construirBloqueo({ modo: "dias", desde: "2026-12-24", hasta: "2026-12-24", ...base }).datos,
    { date: "2026-12-24", kind: "TIME_OFF", reason: null });
  assert.equal(desfaseZona("2026-12-24"), "-03:00");
  assert.deepEqual(construirBloqueo({ modo: "dias", desde: "2026-12-24", hasta: "2026-12-26", ...base }).datos,
    { startsAt: "2026-12-24T00:00:00-03:00", endsAt: "2026-12-27T00:00:00-03:00", kind: "TIME_OFF", reason: null });
  assert.deepEqual(construirBloqueo({ modo: "horas", fecha: "2026-12-24", inicio: "13:00", fin: "16:00", kind: "BREAK", reason: "Almuerzo" }).datos,
    { startsAt: "2026-12-24T13:00:00-03:00", endsAt: "2026-12-24T16:00:00-03:00", kind: "BREAK", reason: "Almuerzo" });
  assert.ok(construirBloqueo({ modo: "dias", desde: "2026-12-01", hasta: "2027-01-01", ...base }).error);
  assert.ok(construirBloqueo({ modo: "dias", desde: "2026-12-10", hasta: "2026-12-09", ...base }).error);
  assert.ok(construirBloqueo({ modo: "horas", fecha: "2026-12-24", inicio: "16:00", fin: "13:00", ...base }).error);
  assert.ok(construirBloqueo({ modo: "dias", desde: "2026-12-24", hasta: "2026-12-24", kind: "BREAK", reason: "x".repeat(501) }).error);
});

const perfil = (id: string, displayName: string, active: boolean, userId = "u-" + id): BarberoAdmin =>
  ({ id, displayName, bio: null, active, userId, scheduleVersion: 3, createdAt: "", updatedAt: "" });

test("Perfiles: validación, cambios mínimos, cuentas disponibles y filtros", () => {
  assert.ok(validarBarbero({ displayName: " ", bio: "" }).errores.displayName);
  assert.ok(validarBarbero({ displayName: "Facu", bio: "x".repeat(501) }).errores.bio);
  assert.deepEqual(validarBarbero({ displayName: " Facu ", bio: " " }).datos, { displayName: "Facu", bio: null });
  const facu = perfil("1", "Facu", true);
  assert.equal(cambiosBarbero(facu, { displayName: "Facu", bio: null }), null);
  assert.deepEqual(cambiosBarbero(facu, { displayName: "Facundo", bio: null }), { displayName: "Facundo" });
  const usuarios = [
    { id: "u-1", enabled: true, role: { name: "BARBER" }, barberProfile: null },
    { id: "u-9", enabled: true, role: { name: "BARBER" }, barberProfile: null },
    { id: "u-8", enabled: false, role: { name: "BARBER" }, barberProfile: null },
    { id: "cliente", enabled: true, role: { name: "CLIENT" }, barberProfile: null },
    { id: "admin", enabled: true, role: { name: "ADMIN" }, barberProfile: null },
    { id: "asociado", enabled: true, role: { name: "BARBER" }, barberProfile: { id: "inactivo" } },
  ] as UsuarioAdmin[];
  assert.deepEqual(usuariosSinPerfil(usuarios, [facu]).map((u) => u.id), ["u-9"]);
  const lista = [facu, perfil("2", "Matí", false)];
  assert.equal(filtrarBarberos(lista, "", "todos").length, 2);
  assert.deepEqual(filtrarBarberos(lista, "mati", "inactivos").map((b) => b.id), ["2"]);
  assert.equal(filtrarBarberos(lista, "", "activos").length, 1);
});

test("Contraseña de alta: mínimo, espacios y límite UTF-8 sin truncar", () => {
  const base = { name: "Prueba", surname: "Local", email: "mock@example.invalid" };
  for (const password of ["", " ".repeat(12), "x".repeat(11), "á".repeat(37)]) {
    assert.ok(validarCuentaBarbero({ ...base, password }).password);
  }
  assert.deepEqual(validarCuentaBarbero({ ...base, password: "á".repeat(36) }), {});
});

test("Alta BARBER resuelve el rol real y usa POST /users; no envía un rol elegido por el formulario", async (t) => {
  const llamadas = simular(t, (l) => l.metodo === "GET"
    ? Response.json({ datos: [{ id: "rol-cliente", name: "CLIENT" }, { id: "rol-barbero", name: "BARBER" }] })
    : Response.json({ datos: { id: "nueva", role: { name: "BARBER" }, barberProfile: null } }, { status: 201 }));
  const datos = { name: "Prueba", surname: "Local", email: "mock@example.invalid", password: crypto.randomUUID() };
  await api.panel.crearCuentaBarbero("", datos);
  assert.deepEqual(llamadas.map((l) => `${l.metodo} ${l.ruta}`), ["GET /api/users/roles", "POST /api/users"]);
  assert.equal((llamadas[1]!.cuerpo as { roleId: string }).roleId, "rol-barbero");
  assert.ok(llamadas.every((l) => l.auth === undefined));
});

test("Sin rol BARBER no crea cuentas; errores de correo duplicado no reintentan escrituras", async (t) => {
  const datos = { name: "Prueba", surname: "Local", email: "mock@example.invalid", password: crypto.randomUUID() };
  let sinRol = true;
  const llamadas = simular(t, (l) => l.metodo === "GET"
    ? Response.json({ datos: sinRol ? [] : [{ id: "rol-barbero", name: "BARBER" }] })
    : Response.json({ error: { codigo: "EMAIL_DUPLICADO", mensaje: "Correo ya registrado." } }, { status: 409 }));
  await assert.rejects(api.panel.crearCuentaBarbero("", datos), (e: unknown) => e instanceof ErrorApi && e.codigo === "ROL_INEXISTENTE");
  assert.equal(llamadas.length, 1);
  sinRol = false;
  await assert.rejects(api.panel.crearCuentaBarbero("", datos), (e: unknown) => e instanceof ErrorApi && e.codigo === "EMAIL_DUPLICADO");
  assert.equal(llamadas.filter((l) => l.metodo === "POST").length, 1);
});

test("Permisos de presentación: secciones solo para ADMIN", () => {
  assert.equal(permisosPanel("ADMIN").esAdmin, true);
  assert.deepEqual(permisosPanel("ADMIN").pendientes, []);
  assert.equal(permisosPanel("BARBER").esAdmin, false);
});

type Llamada = { ruta: string; metodo: string; cuerpo: unknown; auth?: string; consulta: URLSearchParams };
function simular(t: test.TestContext, responder: (l: Llamada) => Response) {
  const llamadas: Llamada[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, opciones: RequestInit) => {
    const u = new URL(url);
    const headers = opciones.headers as Record<string, string>;
    const l = { ruta: u.pathname, metodo: opciones.method ?? "GET", cuerpo: opciones.body ? JSON.parse(opciones.body as string) : undefined, auth: headers.Authorization, consulta: u.searchParams };
    llamadas.push(l);
    return responder(l);
  });
  return llamadas;
}

test("Barberos: contratos reales con cookie (solo simulación)", async (t) => {
  const llamadas = simular(t, (l) => l.metodo === "DELETE" ? new Response(null, { status: 204 })
    : l.metodo === "GET" ? Response.json({ datos: [perfil("1", "Facu", true)], paginacion: { totalPaginas: 1 } })
      : Response.json({ datos: l.ruta.endsWith("/services") ? [] : perfil("1", "Facu", true) }, { status: l.metodo === "POST" ? 201 : 200 }));
  assert.equal((await consultarBarberosAdmin("tk", new AbortController().signal)).length, 1);
  await api.panel.crearBarbero("tk", { userId: "u-9", displayName: "Nuevo", bio: null });
  await api.panel.editarBarbero("tk", "1", { active: true });
  await api.panel.desactivarBarbero("tk", "1");
  await api.panel.asignarServicios("tk", "1", ["s1", "s2"]);
  assert.deepEqual(llamadas.map((l) => `${l.metodo} ${l.ruta}`), [
    "GET /api/barbers/admin", "POST /api/barbers", "PATCH /api/barbers/1", "DELETE /api/barbers/1", "PUT /api/barbers/1/services",
  ]);
  assert.ok(llamadas.every((l) => l.auth === undefined));
  assert.deepEqual(llamadas[1]!.cuerpo, { userId: "u-9", displayName: "Nuevo", bio: null });
  assert.deepEqual(llamadas[2]!.cuerpo, { active: true });
  assert.deepEqual(llamadas[4]!.cuerpo, { serviceIds: ["s1", "s2"] });
});

test("Horarios: envía la versión leída y propaga 409 AGENDA_DESACTUALIZADA sin reintentar", async (t) => {
  const llamadas = simular(t, (l) => l.metodo === "PUT"
    ? Response.json({ error: { codigo: "AGENDA_DESACTUALIZADA", mensaje: "La agenda cambió." } }, { status: 409 })
    : Response.json({ datos: { barberId: "1", timeZone: "America/Argentina/Buenos_Aires", version: 7, from: "2026-12-13", to: "2027-01-12", intervals: [], blocks: [] } }));
  const agenda = await api.panel.agendaBarbero("tk", "1", { from: "2026-12-13", to: "2027-01-12" });
  assert.equal(llamadas[0]!.consulta.get("from"), "2026-12-13");
  const intervals = intervalosParaGuardar([fila(1, "16:00", "21:00"), fila(1, "09:00", "13:00")]);
  await assert.rejects(api.panel.guardarSemana("tk", "1", agenda.version, intervals),
    (e: unknown) => e instanceof ErrorApi && e.estado === 409 && e.codigo === "AGENDA_DESACTUALIZADA");
  assert.equal(llamadas.filter((l) => l.metodo === "PUT").length, 1);
  assert.deepEqual(llamadas[1]!.cuerpo, { version: 7, intervals: [{ weekday: 1, start: "09:00", end: "13:00" }, { weekday: 1, start: "16:00", end: "21:00" }] });
  assert.equal(llamadas[1]!.ruta, "/api/barbers/1/schedule");
});

test("Bloqueos: POST y DELETE con los contratos reales (solo simulación)", async (t) => {
  const llamadas = simular(t, (l) => l.metodo === "DELETE" ? new Response(null, { status: 204 }) : Response.json({ datos: { id: "b1" } }, { status: 201 }));
  const { datos } = construirBloqueo({ modo: "dias", desde: "2026-12-24", hasta: "2026-12-24", kind: "UNAVAILABLE", reason: "" });
  await api.panel.crearBloqueo("tk", "1", datos!);
  await api.panel.eliminarBloqueo("tk", "1", "b1");
  assert.deepEqual(llamadas.map((l) => `${l.metodo} ${l.ruta}`), ["POST /api/barbers/1/blocks", "DELETE /api/barbers/1/blocks/b1"]);
  assert.deepEqual(llamadas[0]!.cuerpo, { date: "2026-12-24", kind: "UNAVAILABLE", reason: null });
});

for (const [estado, codigo] of [[403, "SIN_PERMISOS"], [409, "TURNOS_AFECTADOS"], [401, "SESION_INVALIDA"]] as const) {
  test(`Propaga ${estado} ${codigo} en escrituras sin reintentar`, async (t) => {
    const llamadas = simular(t, () => Response.json({ error: { codigo, mensaje: "Simulado" } }, { status: estado }));
    await assert.rejects(api.panel.desactivarBarbero("tk", "1"), (e: unknown) => e instanceof ErrorApi && e.estado === estado && e.codigo === codigo);
    assert.equal(llamadas.length, 1);
  });
}
