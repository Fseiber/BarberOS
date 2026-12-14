import type { PrismaClient, Prisma } from "../src/generated/prisma/client";
import { crearAdministradorInicial } from "../src/modules/auth/admin-bootstrap.service";
import { verifyPassword } from "../src/modules/auth/passwords";
import type { DatosAdministradorInicial } from "../src/modules/auth/auth.schemas";
import { demoConnection, seedDemo } from "./demo-seed";
import type { NeonDemoAuthorization } from "./neon-demo-authorization";
import { NeonConfigError } from "./neon-config";

const roles = [
  { name: "ADMIN", description: "Dueño o encargado de la barbería" },
  { name: "BARBER", description: "Barbero que atiende turnos" },
  { name: "CLIENT", description: "Cliente que reserva turnos" },
];

export async function initializeNeonDemo(
  prisma: Pick<PrismaClient, "$transaction">,
  env: NodeJS.ProcessEnv,
  authorization: NeonDemoAuthorization,
  administrator: DatosAdministradorInicial,
) {
  demoConnection(env, authorization); // Antes de cualquier operación de base.
  return prisma.$transaction(async (tx) => {
    for (const role of roles) {
      // No sobrescribe descripciones editadas ni cambia los roles existentes.
      await tx.role.upsert({ where: { name: role.name }, update: {}, create: role });
    }
    // Seed y bootstrap conservan sus operaciones, dentro de esta única transacción.
    const withinTransaction = {
      $transaction: (work: (connection: Prisma.TransactionClient) => Promise<unknown>) => work(tx),
    } as Pick<PrismaClient, "$transaction">;
    const demo = await seedDemo(withinTransaction, env, undefined, authorization);
    const existing = await tx.user.findFirst({ where: { enabled: true, role: { name: "ADMIN" } },
      select: { id: true, email: true, passwordHash: true } });
    let adminCreated = false;
    if (existing) {
      if (existing.email !== administrator.email || !await verifyPassword(existing.passwordHash, administrator.password)) {
        throw new NeonConfigError("Ya existe un ADMIN ajeno a las credenciales privadas de esta carga. No se reemplazó ninguna cuenta.");
      }
    } else {
      await crearAdministradorInicial(administrator, withinTransaction);
      adminCreated = true;
    }
    return { ...demo, adminCreated };
  }, { isolationLevel: "Serializable", maxWait: 10000, timeout: 60000 });
}
