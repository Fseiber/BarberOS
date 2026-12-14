import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { demoConnection, DemoSeedError, seedDemo } from "./demo-seed";

async function main() {
  // Validar antes de construir el cliente; sin import de la conexión de la app.
  const connectionString = demoConnection(process.env);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }), log: [] });
  try {
    const result = await seedDemo(prisma, process.env);
    console.log("Seed demo completado:", result);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Los errores del driver/Prisma podrían incluir conexión, parámetros o hashes.
  console.error(error instanceof DemoSeedError ? error.message :
    "No se pudo cargar la demo. La transacción no se confirmó; revisar la base aislada y reintentar.");
  process.exitCode = 1;
});
