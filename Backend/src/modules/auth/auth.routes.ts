import { json, Router } from "express";
import { autenticar } from "../../shared/middleware/auth.middleware";
import { protegerOrigen } from "../../shared/middleware/csrf.middleware";
import { rateLimit } from "express-rate-limit";
import { limiteLoginCuenta, limiteLoginIp } from "../../shared/middleware/loginRateLimit.middleware";
import { manejarErrores } from "../../shared/middleware/errorHandler.middleware";
import { consultarIdentidad, login, registro, logout, validarCredenciales } from "./auth.controller";

const rutasAutenticacion = Router();
rutasAutenticacion.post("/login",
  protegerOrigen, limiteLoginIp, json({ limit: "4kb" }), validarCredenciales, limiteLoginCuenta, login,
);
rutasAutenticacion.post("/register", protegerOrigen,
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false,
    message: { error: { codigo: "INTENTOS_EXCEDIDOS", mensaje: "Demasiados registros. Intentá más tarde." } } }),
  json({ limit: "4kb" }), registro);
// Permite borrar una cookie vencida o inválida sin exigir sesión vigente.
rutasAutenticacion.post("/logout", protegerOrigen, logout);
rutasAutenticacion.get("/me", autenticar, consultarIdentidad);
rutasAutenticacion.use(manejarErrores);
export default rutasAutenticacion;
