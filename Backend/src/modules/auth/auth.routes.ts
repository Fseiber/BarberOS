import { json, Router } from "express";
import { autenticar } from "../../shared/middleware/auth.middleware";
import { protegerOrigen } from "../../shared/middleware/csrf.middleware";
import { limiteLoginCuenta, limiteLoginIp, limiteRegistroIp } from "../../shared/middleware/loginRateLimit.middleware";
import { manejarErrores } from "../../shared/middleware/errorHandler.middleware";
import { consultarIdentidad, login, registro, logout, validarCredenciales } from "./auth.controller";

const rutasAutenticacion = Router();
rutasAutenticacion.post("/login",
  protegerOrigen, limiteLoginIp, json({ limit: "4kb" }), validarCredenciales, limiteLoginCuenta, login,
);
rutasAutenticacion.post("/register", protegerOrigen, limiteRegistroIp,
  json({ limit: "4kb" }), registro);
// Permite borrar una cookie vencida o inválida sin exigir sesión vigente.
rutasAutenticacion.post("/logout", protegerOrigen, logout);
rutasAutenticacion.get("/me", autenticar, consultarIdentidad);
rutasAutenticacion.use(manejarErrores);
export default rutasAutenticacion;
