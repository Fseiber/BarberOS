import { randomBytes } from "node:crypto";
import { hashPassword as defaultHashPassword, esquemaContrasenaNueva } from "../src/modules/auth/passwords";
import type { PrismaClient } from "../src/generated/prisma/client";
import { authorizedNeonDemoConnection, type NeonDemoAuthorization } from "./neon-demo-authorization";

export class DemoSeedError extends Error {}

// Identidades públicas estables, independientes de nombres/emails editables.
const id = (group: number, index: number) =>
  `d37a000${group}-7100-4000-8000-${String(index).padStart(12, "0")}`;

export const demoServices = [
  { id: id(1, 1), name: "Corte clásico", price: "10000.00", durationMin: 30 },
  { id: id(1, 2), name: "Barba", price: "6000.00", durationMin: 20 },
  { id: id(1, 3), name: "Perfilado de cejas", price: "3000.00", durationMin: 10 },
  { id: id(1, 4), name: "Combo completo", price: "17000.00", durationMin: 60 },
];

export const demoBarbers = ["Facu", "Mati", "Gustavo", "Gabriel"].map((name, i) => ({
  id: id(2, i + 1), profileId: id(3, i + 1), name,
  email: `${name.toLowerCase()}@demo.barberos.invalid`,
  passwordVariable: `DEMO_PASSWORD_${name.toUpperCase()}`,
}));

export const demoIntervals = Array.from({ length: 6 }, (_, i) => i + 1).flatMap((weekday) => [
  { weekday, startMinute: 540, endMinute: 780 },
  { weekday, startMinute: 960, endMinute: 1260 },
]);

// No carga dotenv ni consulta DATABASE_URL: la conexión requiere opt-in separado.
export function demoConnection(env: NodeJS.ProcessEnv, authorization?: NeonDemoAuthorization): string {
  if (authorization) return authorizedNeonDemoConnection(env, authorization);
  if (!["development", "test"].includes(env["NODE_ENV"] ?? "")) {
    throw new DemoSeedError("El seed demo exige NODE_ENV=development o test; producción está prohibida.");
  }
  for (const key of ["APP_ENV", "ENVIRONMENT", "VERCEL_ENV", "RAILWAY_ENVIRONMENT_NAME"]) {
    if (/^(prod|production)$/i.test((env[key] ?? "").trim())) {
      throw new DemoSeedError("El seed demo está prohibido en producción.");
    }
  }
  try {
    const raw = env["DEMO_DATABASE_URL"];
    if (!raw) throw new Error();
    const url = new URL(raw);
    if (!["postgres:", "postgresql:"].includes(url.protocol)
      || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
      || decodeURIComponent(url.pathname) !== "/barberos_demo"
      || url.search || url.hash) throw new Error();
    return raw;
  } catch {
    throw new DemoSeedError("DEMO_DATABASE_URL debe apuntar a PostgreSQL local, base barberos_demo, sin parámetros ni fragmentos.");
  }
}

function demoPasswords(env: NodeJS.ProcessEnv) {
  return demoBarbers.map(({ passwordVariable }) => {
    const value = env[passwordVariable];
    if (value !== undefined && !esquemaContrasenaNueva.safeParse(value).success) {
      throw new DemoSeedError(`${passwordVariable} debe tener al menos 12 caracteres, hasta 72 bytes UTF-8 y no ser solo espacios.`);
    }
    return value ?? randomBytes(32).toString("base64url");
  });
}

export async function seedDemo(
  prisma: Pick<PrismaClient, "$transaction">,
  env: NodeJS.ProcessEnv,
  hashPassword: (value: string) => Promise<string> = defaultHashPassword,
  authorization?: NeonDemoAuthorization,
) {
  demoConnection(env, authorization);
  const passwords = demoPasswords(env);
  // Hash fuera de la transacción; nunca se devuelve ni registra el secreto.
  const hashes = await Promise.all(passwords.map(hashPassword));
  return prisma.$transaction(async (tx) => {
    const role = await tx.role.findUnique({ where: { name: "BARBER" } });
    if (!role) throw new DemoSeedError("Falta el rol BARBER. Preparar los roles básicos en la base demo antes de continuar.");
    const result = { servicesCreated: 0, barbersCreated: 0, servicesSkipped: 0, barbersSkipped: 0 };
    for (const service of demoServices) {
      if (await tx.service.findUnique({ where: { id: service.id } })) {
        result.servicesSkipped++;
        continue;
      }
      if (await tx.service.findUnique({ where: { name: service.name } })) {
        throw new DemoSeedError("Un servicio demo coincide con un registro ajeno. No se aplicó la carga.");
      }
      await tx.service.create({ data: service });
      result.servicesCreated++;
    }
    for (const [index, barber] of demoBarbers.entries()) {
      // Omitir toda la cuenta preserva incluso relaciones borradas/editadas a mano.
      if (await tx.user.findUnique({ where: { id: barber.id } })) {
        result.barbersSkipped++;
        continue;
      }
      if (await tx.user.findUnique({ where: { email: barber.email } })) {
        throw new DemoSeedError("Un email demo coincide con una cuenta ajena. No se aplicó la carga.");
      }
      await tx.user.create({ data: {
        id: barber.id, name: barber.name, surname: "Demo", email: barber.email,
        passwordHash: hashes[index]!, roleId: role.id,
        barberProfile: { create: {
          id: barber.profileId, displayName: barber.name,
          services: { create: demoServices.map((service) => ({ serviceId: service.id })) },
          intervals: { create: demoIntervals },
        } },
      } });
      result.barbersCreated++;
    }
    return result;
  }, { isolationLevel: "Serializable", maxWait: 5000, timeout: 15000 });
}
