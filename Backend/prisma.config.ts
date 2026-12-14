import "dotenv/config";
import { defineConfig } from "prisma/config";
import { urlMigraciones } from "./src/config/production";

const migrationUrl = urlMigraciones(process.env);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: migrationUrl ? { url: migrationUrl } : {},
});
