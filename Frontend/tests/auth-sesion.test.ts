import test from "node:test";
import assert from "node:assert/strict";
import { api, ErrorApi } from "../src/lib/api";
import { destinoLogin, destinoSesion, limpiarSesionAnterior } from "../src/lib/sesion";

test("login, registro y logout usan cookie y cabecera CSRF, sin Authorization", async (t) => {
  const requests: RequestInit[] = [];
  t.mock.method(globalThis, "fetch", async (url: string | URL | Request, options: RequestInit) => {
    requests.push(options);
    return String(url).endsWith("/logout") ? new Response(null, { status: 204 }) : Response.json({ datos: {
      usuario: { role: { name: "CLIENT" } }, expiresIn: 900,
    } });
  });
  const session = await api.autenticacion.iniciarSesion("mock@example.invalid", "password-solo-mock");
  assert.equal(session.usuario.role.name, "CLIENT");
  assert.ok(!("accessToken" in session));
  await api.autenticacion.registrar({ name: "Mock", surname: "Cliente", email: "mock@example.invalid", password: "password-solo-mock" });
  await api.panel.crearServicio("argumento-legado-ignorado", { name: "Mock", price: "1", durationMin: 30, description: null });
  await api.autenticacion.cerrarSesion();
  for (const request of requests) {
    assert.equal(request.credentials, "same-origin");
    assert.equal((request.headers as Record<string, string>)["X-BarberOS-CSRF"], "1");
    assert.equal((request.headers as Record<string, string>).Authorization, undefined);
    assert.equal(request.cache, "no-store");
  }
});

test("sesión vencida se propaga como 401 y destinos separan CLIENT del panel", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ error: { codigo: "SESION_INVALIDA", mensaje: "Sesión vencida" } }, { status: 401 }));
  await assert.rejects(api.autenticacion.sesionActual(), (error: unknown) => error instanceof ErrorApi && error.estado === 401);
  assert.equal(destinoLogin(true), "/panel/login?motivo=expirada");
  assert.equal(destinoLogin(), "/panel/login");
  assert.equal(destinoSesion("CLIENT"), "/cuenta");
  assert.equal(destinoSesion("ADMIN"), "/panel/agenda");
  assert.equal(destinoSesion("BARBER"), "/panel/agenda");
});

test("elimina almacenamiento legado sin leer ni guardar JWT", (t) => {
  const removed: string[] = [];
  const storage = { removeItem: (key: string) => removed.push(key),
    getItem: () => { throw new Error("No leer credenciales"); }, setItem: () => { throw new Error("No guardar credenciales"); } };
  Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  t.after(() => { Reflect.deleteProperty(globalThis, "sessionStorage"); Reflect.deleteProperty(globalThis, "localStorage"); });
  limpiarSesionAnterior();
  assert.deepEqual(removed, ["barberos.panel.sesion", "barberos.panel.sesion"]);
});
