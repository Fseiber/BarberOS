import { json, Router, type RequestHandler } from "express";
import { autenticar } from "../../shared/middleware/auth.middleware";
import { requerirRol } from "../../shared/middleware/requireRole.middleware";

import {
  actualizarServicio,
  crearServicio,
  desactivarServicio,
  listarServicios,
  manejarErroresServicios,
  obtenerServicio,
  reactivarServicio,
} from "./services.controller";

const rutasServicios = Router();

// El listado sigue siendo público para activos; consultar inactivos o todos exige ADMIN.
const autorizarFiltroEstado: RequestHandler = async (solicitud, respuesta, siguiente) => {
  const { estado } = solicitud.query;
  if (estado === undefined || estado === "activos") return siguiente();
  await autenticar(solicitud, respuesta, () => requerirRol("ADMIN")(solicitud, respuesta, siguiente));
};

rutasServicios.get("/", autorizarFiltroEstado, listarServicios);
rutasServicios.get("/:id", obtenerServicio);
rutasServicios.use(autenticar, requerirRol("ADMIN"), json({ limit: "16kb" }));
rutasServicios.post("/", crearServicio);
rutasServicios.patch("/:id", actualizarServicio);
rutasServicios.delete("/:id", desactivarServicio);
rutasServicios.patch("/:id/activar", reactivarServicio);
rutasServicios.use(manejarErroresServicios);

export default rutasServicios;
