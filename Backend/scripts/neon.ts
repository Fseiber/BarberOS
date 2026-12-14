import { spawn } from "node:child_process";
import { join } from "node:path";
import { loadNeonConnections, checkNeonConnections, NeonConfigError, neonMigrationEnvironment } from "./neon-config";

async function main() {
  const action = process.argv[2];
  if (action !== "check" && action !== "migrate") throw new NeonConfigError("Acción Neon no admitida.");
  const connections = loadNeonConnections();
  if (action === "check") {
    console.log("Comprobación Neon (sin URLs ni credenciales):", await checkNeonConnections(connections));
    return;
  }
  // Esta rama SOLO se ejecuta con el comando explícito db:neon:migrate:deploy.
  // Equivale a prisma migrate deploy; nunca migrate dev/reset ni seeds.
  const child = spawn(process.execPath, [join(__dirname, "..", "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], {
    cwd: join(__dirname, ".."), env: neonMigrationEnvironment(connections, process.env),
    stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  // No reenviar logs de CLI/driver que puedan incluir conexión o credenciales.
  child.stdout.resume();
  child.stderr.resume();
  const code = await new Promise<number>((resolve, reject) => {
    child.once("error", () => reject(new NeonConfigError("No se pudo iniciar Prisma CLI.")));
    child.once("close", (status) => resolve(status ?? 1));
  });
  if (code !== 0) throw new NeonConfigError("Prisma migrate deploy no terminó correctamente. Se omitieron sus logs para proteger las credenciales; revisar el estado antes de reintentar.");
  console.log("Prisma migrate deploy completado en Neon.");
}

main().catch((error: unknown) => {
  console.error(error instanceof NeonConfigError ? error.message : "No se pudo completar la tarea Neon; detalles omitidos para proteger secretos.");
  process.exitCode = 1;
});
