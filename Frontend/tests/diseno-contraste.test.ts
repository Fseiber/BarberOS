import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = readFileSync("src/app/globals.css", "utf8");
function token(nombre: string) {
  const valor = css.match(new RegExp("--" + nombre + ":\\s*(#[0-9a-fA-F]{6})"))?.[1];
  assert.ok(valor, "Token ausente: " + nombre); return valor;
}
function luminancia(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
}
function contraste(a: string, b: string) {
  const v = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (v[0] + .05) / (v[1] + .05);
}
test("Contraste AA blanco sobre acción roja", () => assert.ok(contraste(token("foreground"), token("accent")) >= 4.5));
test("Contraste AA secundario sobre ambas superficies", () => {
  for (const fondo of ["background", "surface"]) assert.ok(contraste(token("muted"), token(fondo)) >= 4.5);
});
test("Foco distinguible en superficies oscuras", () => {
  for (const fondo of ["background", "surface"]) assert.ok(contraste(token("focus"), token(fondo)) >= 3);
});
