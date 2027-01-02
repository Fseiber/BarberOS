// Cliente de conexion a la base de datos usando Prisma y PostgreSQL

import { PrismaPgInstants } from "./prisma-pg-instants";
import { PrismaClient } from "../../generated/prisma/client";
import { env } from "../../config/env";

const adapter = new PrismaPgInstants({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });
