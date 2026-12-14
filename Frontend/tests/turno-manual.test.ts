import test from "node:test";
import assert from "node:assert/strict";
import { api, ErrorApi } from "../src/lib/api";
import { permisosPanel } from "../src/lib/permisos-panel";
import { cambiarSeleccion } from "../src/lib/seleccion-servicios";
import { armarTurno, horarioOfrecido, interpretarErrorTurno, ofreceTodos, ordenarSeleccion, validarCliente } from "../src/lib/turno-manual";
import type { Disponibilidad, Servicio } from "../src/types/api";

const servicio = (id: string, name: string, price = "1000.00", durationMin = 30) => ({ id, name, price, durationMin }) as Servicio;
const catalogo = [servicio("corte", "Corte clásico"), servicio("barba", "Barba"), servicio("cejas", "Perfilado de cejas"), servicio("combo", "Combo completo", "17000.00", 60)];
const futuro = (horas: number) => new Date(Date.now() + horas * 3_600_000).toISOString().replace(/\.\d{3}Z$/u, ".000Z");
const cotizacion = (ids: string[]): Disponibilidad => ({
  date: "2026-12-14", timeZone: "America/Argentina/Buenos_Aires", quoteVersion: "a".repeat(64), totalDurationMin: 60, totalPrice: "19000.00",
  services: ids.map((id) => ({ id, name: id, price: "1000.00", durationMin: 30 })), slotStepMin: 15, considersAppointments: true,
  slots: [{ startsAt: futuro(5), endsAt: futuro(6), barberId: "b1", barberName: "Facu" }, { startsAt: futuro(-2), endsAt: futuro(-1), barberId: "b1", barberName: "Facu" }],
});
const cliente = { nombre: " Juan Pérez ", telefono: "+54 9 11 1234-5678", notas: " Llamó por teléfono " };

test("BARBER no tiene permisos de ADMIN (la opción «Nuevo turno» depende de esAdmin)", () => {
  assert.equal(permisosPanel("BARBER").esAdmin, false);
  assert.equal(permisosPanel("ADMIN").esAdmin, true);
});

test("Combo completo reemplaza o es reemplazado por sus componentes", () => {
  assert.deepEqual(cambiarSeleccion(catalogo, ["corte", "barba"], "combo").ids, ["combo"]);
  assert.deepEqual(cambiarSeleccion(catalogo, ["combo"], "cejas").ids, ["cejas"]);
  assert.deepEqual(ordenarSeleccion(catalogo, ["cejas", "corte"]), ["corte", "cejas"]);
});

test("Barbero compatible solo si ofrece todos los servicios", () => {
  assert.equal(ofreceTodos([{ id: "corte" }, { id: "barba" }] as never, ["corte", "barba"]), true);
  assert.equal(ofreceTodos([{ id: "corte" }] as never, ["corte", "barba"]), false);
  assert.equal(ofreceTodos(null, ["corte"]), true);
});

test("Solo se aceptan horarios ofrecidos, futuros y del barbero elegido", () => {
  const c = cotizacion(["corte", "barba"]);
  assert.ok(horarioOfrecido(c, c.slots[0]!.startsAt, "b1"));
  assert.equal(horarioOfrecido(c, c.slots[0]!.startsAt, "otro"), undefined);
  assert.equal(horarioOfrecido(c, c.slots[1]!.startsAt, "b1"), undefined, "pasado");
  assert.equal(horarioOfrecido(c, futuro(30), "b1"), undefined, "no ofrecido");
});

test("Arma el cuerpo real de POST /api/appointments", () => {
  const ids = ["corte", "barba"];
  const c = cotizacion(ids);
  const r = armarTurno({ serviceIds: ids, barberId: "b1", startsAt: c.slots[0]!.startsAt, cotizacion: c, cliente });
  assert.deepEqual(r.datos, { serviceIds: ids, barberId: "b1", startsAt: c.slots[0]!.startsAt, quoteVersion: "a".repeat(64),
    clientName: "Juan Pérez", clientPhone: "+5491112345678", notes: "Llamó por teléfono" });
});

test("Rechaza envíos incompletos, cotización desactualizada, horario inválido y datos del cliente", () => {
  const ids = ["corte", "barba"];
  const c = cotizacion(ids);
  const base = { serviceIds: ids, barberId: "b1", startsAt: c.slots[0]!.startsAt, cotizacion: c, cliente };
  assert.ok(armarTurno({ ...base, serviceIds: [] }).error);
  assert.ok(armarTurno({ ...base, barberId: null }).error);
  assert.ok(armarTurno({ ...base, serviceIds: ["corte"] }).error, "la cotización no corresponde a la selección");
  assert.ok(armarTurno({ ...base, startsAt: futuro(30) }).error);
  assert.ok(armarTurno({ ...base, startsAt: c.slots[1]!.startsAt }).error);
  const r = armarTurno({ ...base, cliente: { nombre: " ", telefono: "1234", notas: "x".repeat(501) } });
  assert.deepEqual(Object.keys(r.errores ?? {}).sort(), ["nombre", "notas", "telefono"]);
  assert.match(validarCliente({ nombre: "", telefono: "", notas: "" }).nombre!, /cliente/u);
});

test("Errores de la API: ocupado, catálogo, combo, sesión y permisos", () => {
  const e = (estado: number, codigo: string, m = "msg") => new ErrorApi(estado, codigo, m);
  assert.equal(interpretarErrorTurno(e(409, "HORARIO_OCUPADO")).accion, "recargar-horarios");
  assert.equal(interpretarErrorTurno(e(409, "CATALOGO_CAMBIADO")).accion, "recargar-catalogo");
  assert.equal(interpretarErrorTurno(e(409, "IDEMPOTENCIA_INCOMPATIBLE")).accion, "nueva-clave");
  assert.equal(interpretarErrorTurno(e(400, "SERVICIOS_INCOMPATIBLES", "Combo completo ya incluye…")).mensaje, "Combo completo ya incluye…");
  assert.match(interpretarErrorTurno(e(401, "SESION_INVALIDA")).mensaje, /sesión venció/u);
  assert.match(interpretarErrorTurno(e(403, "SIN_PERMISOS")).mensaje, /permisos/u);
});

test("POST /api/appointments con cookie e Idempotency-Key (solo simulación)", async (t) => {
  const llamadas: { url: string; metodo?: string; headers: Record<string, string>; cuerpo: unknown }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, o: RequestInit) => {
    llamadas.push({ url: new URL(url).pathname, metodo: o.method, headers: o.headers as Record<string, string>, cuerpo: JSON.parse(o.body as string) });
    return Response.json({ datos: { appointment: { id: "t1", startsAt: futuro(5) }, managementToken: "x", managementExpiresAt: "", replayed: false } }, { status: 201 });
  });
  const c = cotizacion(["combo"]);
  const { datos } = armarTurno({ serviceIds: ["combo"], barberId: "b1", startsAt: c.slots[0]!.startsAt, cotizacion: c, cliente });
  const r = await api.panel.crearTurno("tk", datos!, "k".repeat(43));
  assert.equal(r.appointment.id, "t1");
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0]!.url, "/api/appointments");
  assert.equal(llamadas[0]!.metodo, "POST");
  assert.equal(llamadas[0]!.headers.Authorization, undefined);
  assert.equal(llamadas[0]!.headers["X-BarberOS-CSRF"], "1");
  assert.equal(llamadas[0]!.headers["Idempotency-Key"], "k".repeat(43));
  assert.deepEqual(llamadas[0]!.cuerpo, datos);
});

for (const [estado, codigo] of [[409, "HORARIO_OCUPADO"], [409, "CATALOGO_CAMBIADO"], [400, "SERVICIOS_INCOMPATIBLES"], [401, "SESION_INVALIDA"], [403, "SIN_PERMISOS"]] as const) {
  test(`Propaga ${estado} ${codigo} sin reintentar la escritura`, async (t) => {
    let n = 0;
    t.mock.method(globalThis, "fetch", async () => { n++; return Response.json({ error: { codigo, mensaje: "Simulado" } }, { status: estado }); });
    const c = cotizacion(["corte"]);
    const { datos } = armarTurno({ serviceIds: ["corte"], barberId: "b1", startsAt: c.slots[0]!.startsAt, cotizacion: c, cliente });
    await assert.rejects(api.panel.crearTurno("tk", datos!, "k".repeat(43)), (e: unknown) => e instanceof ErrorApi && e.estado === estado && e.codigo === codigo);
    assert.equal(n, 1);
  });
}
