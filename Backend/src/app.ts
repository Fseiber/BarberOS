import express from "express";
import { env } from "./config/env";
import { crearConfianzaProxy } from "./config/production";
import { prisma } from "./shared/db/connection";
import rutasAutenticacion from "./modules/auth/auth.routes";
import rutasUsuarios from "./modules/users/users.routes";
import rutasServicios from "./modules/services/services.routes";
import rutasBarberos from "./modules/barbers/barbers.routes";
import rutasHorarios from "./modules/schedules/schedules.routes";
import rutasTurnos from "./modules/appointments/appointments.routes";
import rutasTurnosPublicos from "./modules/appointments/appointments.public.routes";


const app = express();
// Socket ignora cabeceras externas. CIDR recorre los saltos hasta el primero no confiable.
// Nunca se habilitan trust proxy=true ni cantidades fijas de saltos.
app.set("trust proxy", env.TRUST_PROXY_MODE === "socket" ? false
  : env.TRUST_PROXY_CIDRS?.length ? crearConfianzaProxy(env.TRUST_PROXY_CIDRS) : false);

app.use("/api/auth", rutasAutenticacion);
app.use("/api/users", rutasUsuarios);
app.use("/api/services", rutasServicios);
app.use("/api/barbers", rutasHorarios);
app.use("/api/barbers", rutasBarberos);
app.use("/api/appointments", rutasTurnos);
app.use("/api/public/appointments", rutasTurnosPublicos);

// Health check endpoint
app.get("/api/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "OK", db: "connected" });
  } catch (error) {
    res.status(503).json({ status: "ERROR", db: "disconnected" });
  }
});

export default app;
