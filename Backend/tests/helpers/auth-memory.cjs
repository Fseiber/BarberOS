const { randomBytes, randomUUID } = require("node:crypto");

// Fixture exclusiva de pruebas: ninguna instancia de Prisma ni conexión de PostgreSQL.
exports.crearAppMemoria = ({ production = true, origin = "https://barberos.example", proxyMode = "socket", proxyCidrs = [] } = {}) => {
// Bloquear la conexión ANTES de importar la aplicación. No se carga dotenv ni PrismaPg.
const settings = { NODE_ENV: production ? "production" : "test", JWT_SECRET: randomBytes(32).toString("base64"),
  JWT_ISSUER: "auth-mock", JWT_AUDIENCE: "auth-mock", AUTH_ALLOWED_ORIGINS: [origin],
  TRUST_PROXY_MODE: proxyMode, TRUST_PROXY_CIDRS: proxyCidrs };
require.cache[require.resolve("../../src/config/env.ts")] = { exports: { env: settings } };
const users = [], writes = [];
const roles = ["ADMIN", "BARBER", "CLIENT"].map((name) => ({ id: randomUUID(), name }));
const { Prisma } = require("../../src/generated/prisma/client.ts");
const select = (user, fields) => Object.fromEntries(Object.keys(fields).map((key) => [key, user[key]]));
const db = {
  role: { findUnique: async ({ where }) => roles.find((r) => r.name === where.name || r.id === where.id) ?? null },
  user: {
    findUnique: async ({ where, select: fields }) => {
      const user = users.find((u) => where.id ? u.id === where.id : u.email === where.email);
      return user ? select(user, fields) : null;
    },
    create: async ({ data, select: fields }) => {
      if (users.some((u) => u.email === data.email)) throw new Prisma.PrismaClientKnownRequestError("duplicate", { code: "P2002", clientVersion: "mock" });
      writes.push(structuredClone(data));
      const user = { id: randomUUID(), phone: null, enabled: true, ...data, role: roles.find((r) => r.id === data.roleId) };
      users.push(user);
      return select(user, fields);
    },
  },
};
const prisma = new Proxy(db, { get(target, key) {
  if (!(key in target)) throw new Error("Operación de base no simulada: " + String(key));
  return target[key];
} });
require.cache[require.resolve("../../src/shared/db/connection.ts")] = { exports: { prisma } };
const app = require("../../src/app.ts").default;

const { COOKIE_SESION } = require("../../src/modules/auth/auth.cookies.ts");
return { settings, users, writes, roles, app, Prisma, COOKIE_SESION };
};
