import test from "node:test";
import assert from "node:assert/strict";
import { cambiarSeleccion, totalSeleccion } from "../src/lib/seleccion-servicios";
import { consultarDia, invalidarDisponibilidad } from "../src/lib/disponibilidad-reservas";
import { ErrorApi } from "../src/lib/api";
import { fechasReservables } from "../src/lib/reservas";
import type { Servicio, Disponibilidad } from "../src/types/api";

const servicios: Servicio[] = [
  ["corte-variable", "Corte clásico", "10000.00", 30],
  ["barba-variable", "Barba", "6000.00", 20],
  ["cejas-variable", "Perfilado de cejas", "3000.00", 10],
  ["combo-variable", "Combo completo", "17000.00", 60],
].map(([id, name, price, durationMin]) => ({
  id: String(id), name: String(name), price: String(price), durationMin: Number(durationMin),
  description: null, active: true, createdAt: "", updatedAt: "",
}));

test("individuales: corte, barba y cejas conservan total y duración", () => {
  let ids: string[] = [];
  for (const s of servicios.slice(0, 3)) ids = cambiarSeleccion(servicios, ids, s.id).ids;
  assert.deepEqual(totalSeleccion(servicios, ids), { price: "19000.00", durationMin: 60 });
});

test("combo reemplaza individuales y conserva $17000 / 60 minutos", () => {
  const seleccion = cambiarSeleccion(servicios, servicios.slice(0, 3).map((s) => s.id), servicios[3].id);
  assert.deepEqual(seleccion.ids, [servicios[3].id]);
  assert.match(seleccion.mensaje!, /reemplazamos/u);
  assert.deepEqual(totalSeleccion(servicios, seleccion.ids), { price: "17000.00", durationMin: 60 });
});

test("cada componente quita el combo y puede volver a seleccionarse el combo", () => {
  for (const componente of servicios.slice(0, 3)) {
    const seleccion = cambiarSeleccion(servicios, [servicios[3].id], componente.id);
    assert.deepEqual(seleccion.ids, [componente.id]);
    assert.match(seleccion.mensaje!, /Quitamos Combo/u);
    assert.deepEqual(cambiarSeleccion(servicios, seleccion.ids, servicios[3].id).ids, [servicios[3].id]);
  }
});

test("la regla funciona con otros IDs, mayúsculas y espacios", () => {
  const otros = servicios.map((s, i) => ({ ...s, id: "otro-" + i, name: "  " + s.name.toUpperCase() + "  " }));
  assert.deepEqual(cambiarSeleccion(otros, [otros[0].id], otros[3].id).ids, [otros[3].id]);
  assert.deepEqual(cambiarSeleccion(otros, [otros[3].id], otros[2].id).ids, [otros[2].id]);
});

test("deselección, identificador desconocido y centavos exactos", () => {
  assert.deepEqual(cambiarSeleccion(servicios, [servicios[3].id], servicios[3].id).ids, []);
  assert.deepEqual(cambiarSeleccion(servicios, [], "desconocido").ids, []);
  assert.equal(totalSeleccion([{ ...servicios[0], price: "0.10" }, { ...servicios[1], price: "0.20" }], [servicios[0].id, servicios[1].id]).price, "0.30");
});

const dia = fechasReservables()[1];
function respuesta(date = dia): Disponibilidad {
  return {
    date, timeZone: "America/Argentina/Buenos_Aires", quoteVersion: "a".repeat(64),
    totalDurationMin: 60, totalPrice: "17000.00", services: [], slotStepMin: 15,
    considersAppointments: true, slots: [],
  };
}

test("caché reutiliza el mismo día; otros barberos y actualización consultan nuevamente", async (t) => {
  let peticiones = 0;
  t.mock.method(globalThis, "fetch", async (_url: unknown, options: RequestInit) => {
    assert.equal(options.method, "GET");
    peticiones++;
    return Response.json({ datos: respuesta() });
  });
  const consulta = { date: dia, serviceIds: ["cache-prueba"], barberId: "facu" };
  const signal = new AbortController().signal;
  assert.equal((await consultarDia(consulta, signal)).slots.length, 0);
  await consultarDia(consulta, signal);
  assert.equal(peticiones, 1);
  await consultarDia({ ...consulta, barberId: "mati" }, signal);
  assert.equal(peticiones, 2);
  invalidarDisponibilidad(consulta.serviceIds, consulta.barberId);
  await consultarDia(consulta, signal);
  assert.equal(peticiones, 3);
});

test("consulta abortada antes de empezar no llega a la API", async (t) => {
  let peticiones = 0;
  t.mock.method(globalThis, "fetch", async () => { peticiones++; return Response.json({ datos: respuesta() }); });
  const controller = new AbortController();
  const pendiente = consultarDia({ date: dia, serviceIds: ["aborto"] }, controller.signal);
  controller.abort();
  await assert.rejects(pendiente, { name: "AbortError" });
  assert.equal(peticiones, 0);
});

test("una fecha fuera de ventana se rechaza sin llamar a la API", async (t) => {
  let peticiones = 0;
  t.mock.method(globalThis, "fetch", async () => { peticiones++; return Response.json({ datos: respuesta() }); });
  await assert.rejects(consultarDia({ date: "2000-01-01", serviceIds: ["fecha"] }, new AbortController().signal),
    (error: unknown) => error instanceof ErrorApi && error.estado === 400);
  assert.equal(peticiones, 0);
});

test("503 se conserva como error y no se almacena como un día sin horarios", async (t) => {
  let peticiones = 0;
  t.mock.method(globalThis, "fetch", async () => {
    peticiones++;
    return Response.json({ error: { codigo: "SERVIDOR_NO_DISPONIBLE", mensaje: "Servicio no disponible" } }, { status: 503 });
  });
  const consulta = { date: dia, serviceIds: ["error-503"] };
  for (let i = 0; i < 2; i++) {
    await assert.rejects(consultarDia(consulta, new AbortController().signal),
      (error: unknown) => error instanceof ErrorApi && error.estado === 503);
  }
  assert.equal(peticiones, 2);
});

test("429 detiene nuevos intentos durante el período de espera", async (t) => {
  let peticiones = 0;
  t.mock.method(globalThis, "fetch", async () => {
    peticiones++;
    return Response.json({ error: { codigo: "INTENTOS_EXCEDIDOS", mensaje: "Esperá antes de consultar" } }, { status: 429 });
  });
  const consulta = { date: dia, serviceIds: ["error-429"] };
  for (let i = 0; i < 2; i++) {
    await assert.rejects(consultarDia(consulta, new AbortController().signal),
      (error: unknown) => error instanceof ErrorApi && error.estado === 429);
  }
  assert.equal(peticiones, 1);
});
