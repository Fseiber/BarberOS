import test from "node:test";
import assert from "node:assert/strict";
import { obtenerUrlBackend } from "../config/backend-url";

test("backend local conserva fallback; producción exige URL HTTPS explícita", () => {
  assert.equal(obtenerUrlBackend({}), "http://127.0.0.1:3000");
  assert.equal(obtenerUrlBackend({ NODE_ENV: "development", BARBEROS_API_URL: "http://localhost:3100/" }), "http://localhost:3100");
  assert.equal(obtenerUrlBackend({ NODE_ENV: "production", BARBEROS_API_URL: "https://barberos-api.onrender.com/" }), "https://barberos-api.onrender.com");
  assert.throws(() => obtenerUrlBackend({ NODE_ENV: "production" }), /BARBEROS_API_URL.*obligatoria/);
  assert.throws(() => obtenerUrlBackend({ NODE_ENV: "production", BARBEROS_API_URL: " " }), /obligatoria/);
});

for (const value of ["http://backend.example", "https://localhost", "https://127.0.0.1", "ftp://backend.example", "https://u:secreto@backend.example", "https://backend.example/api", "https://backend.example?token=secreto", "https://backend.example#secreto"]) {
  test("URL de producción inválida se rechaza sin imprimir valores: " + new URL(value).hostname, () => {
    assert.throws(() => obtenerUrlBackend({ NODE_ENV: "production", BARBEROS_API_URL: value }),
      (error: unknown) => error instanceof Error && error.message.includes("BARBEROS_API_URL") && !error.message.includes("secreto"));
  });
}

test("rewrite de Next usa el mismo origen explícito, sin duplicar /api", async () => {
  const before = process.env.BARBEROS_API_URL;
  process.env.BARBEROS_API_URL = "https://api.example.invalid/";
  try {
    const config = (await import("../next.config")).default;
    const rewrites = await config.rewrites!();
    assert.deepEqual(rewrites, [{ source: "/api/:ruta*", destination: "https://api.example.invalid/api/:ruta*" }]);
  } finally {
    if (before === undefined) delete process.env.BARBEROS_API_URL;
    else process.env.BARBEROS_API_URL = before;
  }
});
