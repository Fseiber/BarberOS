const crypto = require("node:crypto");
const { hash, argon2id } = require("argon2");
const baseUrl = process.env.BARBEROS_TEST_BASE_URL || "http://127.0.0.1:3000";
const destino = new URL(baseUrl);
if (!["127.0.0.1", "localhost", "[::1]"].includes(destino.hostname) || destino.protocol !== "http:") throw new Error("Las pruebas requieren un servidor HTTP local");

async function crearCuentaPrueba(db, roleName) {
  const role = (await db.query("SELECT id FROM roles WHERE name=$1", [roleName])).rows[0];
  if (!role) throw new Error("Falta un rol requerido para las pruebas");
  const id = crypto.randomUUID();
  const email = "auth-test-" + crypto.randomUUID() + "@example.com";
  const password = crypto.randomBytes(24).toString("base64url");
  const passwordHash = await hash(password, {
    type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1,
  });
  await db.query(
    "INSERT INTO users (id,name,surname,email,password_hash,enabled,role_id,updated_at) VALUES ($1,$2,$3,$4,$5,true,$6,now())",
    [id, "Prueba JWT", "Integracion", email, passwordHash, role.id],
  );
  return { id, email, password };
}

function authHeaders(token) {
  const cookieName = process.env.NODE_ENV === "production" ? "__Host-barberos-session" : "barberos-session";
  return { Origin: (process.env.AUTH_ALLOWED_ORIGINS || "http://127.0.0.1:3001").split(",")[0].trim(),
    "X-BarberOS-CSRF": "1", ...(token ? { Cookie: cookieName + "=" + token } : {}) };
}
function tokenDeCookie(response) {
  const header = response.headers.get("set-cookie");
  if (!header) throw new Error("Falta cookie de sesión");
  return header.split(";")[0].split("=").slice(1).join("=");
}
async function iniciarSesionPrueba(cuenta) {
  const r = await fetch(baseUrl + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ email: cuenta.email, password: cuenta.password }),
    signal: AbortSignal.timeout(10000),
  });
  if (r.status !== 200) throw new Error("No se pudo autenticar la cuenta de prueba");
  await r.json();
  return tokenDeCookie(r);
}

async function desactivarCuentaPrueba(db, cuenta) {
  await db.query("UPDATE users SET enabled=false WHERE id=$1 AND email=$2", [cuenta.id, cuenta.email]);
}
module.exports = { authHeaders, tokenDeCookie, baseUrl, crearCuentaPrueba, iniciarSesionPrueba, desactivarCuentaPrueba };
