import test from "node:test";
import assert from "node:assert/strict";
import { lunesDeSemana, diasDeSemana, agruparTurnos, consultarSemanaPanel, consultarProximosPanel, proximosFueraDeSemana } from "../src/lib/agenda-semanal";
import { permisosPanel } from "../src/lib/permisos-panel";
import { ErrorApi } from "../src/lib/api";
import type { TurnoInterno } from "../src/types/api";

test("Semana de lunes a domingo, incluso cruzando año", () => {
  assert.equal(lunesDeSemana("2026-12-13"), "2026-12-07");
  assert.deepEqual(diasDeSemana(lunesDeSemana("2027-01-01")), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
});

test("Agrupa por fecha argentina y ordena cronológicamente", () => {
  const turnos = [
    { id: "b", startsAt: "2026-12-14T02:30:00Z" },
    { id: "a", startsAt: "2026-12-13T12:00:00Z" },
    { id: "c", startsAt: "2026-12-14T12:00:00Z" },
  ] as TurnoInterno[];
  const dias = agruparTurnos(["2026-12-13", "2026-12-14"], turnos);
  assert.deepEqual(dias["2026-12-13"].map((t) => t.id), ["a", "b"]);
  assert.deepEqual(dias["2026-12-14"].map((t) => t.id), ["c"]);
});

test("Capacidades UI: ADMIN y BARBER tienen secciones diferentes", () => {
  assert.equal(permisosPanel("ADMIN").esAdmin, true);
  assert.deepEqual(permisosPanel("BARBER"), { esAdmin: false, pendientes: ["Horarios"] });
});

test("ADMIN recorre todas las páginas y conserva filtros", async (t) => {
  const urls: URL[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const parsed = new URL(url);
    urls.push(parsed);
    return Response.json({ datos: [{ id: "turno-" + parsed.searchParams.get("pagina") }], paginacion: { pagina: Number(parsed.searchParams.get("pagina")), limite: 100, total: 101, totalPaginas: 2 } });
  });
  const resultado = await consultarSemanaPanel({ token: "simulado", esAdmin: true, inicio: "2026-12-07", estado: "RESERVED", barbero: "perfil-elegido", signal: new AbortController().signal });
  assert.equal(resultado.datos.length, 2);
  assert.equal(urls.length, 2);
  for (const url of urls) {
    assert.equal(url.pathname, "/api/appointments");
    assert.equal(url.searchParams.get("from"), "2026-12-07");
    assert.equal(url.searchParams.get("to"), "2026-12-13");
    assert.equal(url.searchParams.get("status"), "RESERVED");
    assert.equal(url.searchParams.get("barberId"), "perfil-elegido");
  }
});

test("BARBER solo pide /me y jamás envía un filtro de otro profesional", async (t) => {
  let solicitado: URL | undefined;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    solicitado = new URL(url);
    return Response.json({ datos: [], paginacion: { pagina: 1, limite: 100, total: 0, totalPaginas: 0 } });
  });
  await consultarSemanaPanel({ token: "simulado", esAdmin: false, inicio: "2026-12-07", estado: "", barbero: "otro-perfil", signal: new AbortController().signal });
  assert.equal(solicitado?.pathname, "/api/appointments/me");
  assert.equal(solicitado?.searchParams.has("barberId"), false);
});

for (const estado of [401, 403, 503]) {
  test("Error " + estado + " no dispara consultas alternativas", async (t) => {
    let llamadas = 0;
    t.mock.method(globalThis, "fetch", async () => {
      llamadas++;
      return Response.json({ error: { codigo: "PRUEBA", mensaje: "Error simulado" } }, { status: estado });
    });
    await assert.rejects(consultarSemanaPanel({ token: "simulado", esAdmin: false, inicio: "2026-12-07", estado: "", barbero: "", signal: new AbortController().signal }),
      (error: unknown) => error instanceof ErrorApi && error.estado === estado);
    assert.equal(llamadas, 1);
  });
}

test("Próximos turnos: hoy + 7 días, solo RESERVED y futuros; detecta los que quedan fuera de la semana", async (t) => {
  const urls: URL[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    urls.push(new URL(url));
    return Response.json({ datos: [
      { id: "pasado", startsAt: "2026-12-13T12:00:00Z", endsAt: "2026-12-13T12:30:00Z" },
      { id: "lunes", startsAt: "2026-12-14T12:30:00Z", endsAt: "2026-12-14T13:30:00Z" },
    ], paginacion: { totalPaginas: 1 } });
  });
  const ahora = new Date("2026-12-13T23:30:00Z"); // domingo 13/12 20:30 en Argentina
  const proximos = await consultarProximosPanel({ token: "tk", esAdmin: false, barbero: "", signal: new AbortController().signal, ahora });
  assert.equal(urls[0]!.pathname, "/api/appointments/me");
  assert.equal(urls[0]!.searchParams.get("from"), "2026-12-13");
  assert.equal(urls[0]!.searchParams.get("to"), "2026-12-20");
  assert.equal(urls[0]!.searchParams.get("status"), "RESERVED");
  assert.deepEqual(proximos.map((x) => x.id), ["lunes"]);
  const semanaActual = diasDeSemana(lunesDeSemana("2026-12-13"));
  assert.deepEqual(proximosFueraDeSemana(proximos, semanaActual).map((x) => x.id), ["lunes"]);
  assert.deepEqual(proximosFueraDeSemana(proximos, diasDeSemana("2026-12-14")), []);
});
