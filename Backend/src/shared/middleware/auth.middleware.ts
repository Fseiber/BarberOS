import type { RequestHandler } from "express";
import { sesionInvalida } from "../../modules/auth/auth.errors";
import { obtenerIdentidad } from "../../modules/auth/auth.service";
import { verificarSesion } from "../../modules/auth/auth.tokens";
import { leerCookie } from "../../modules/auth/auth.cookies";
import { protegerOrigen } from "./csrf.middleware";

export const autenticar: RequestHandler = async (solicitud, respuesta, siguiente) => {
  respuesta.set("Cache-Control", "no-store");
  const token = leerCookie(solicitud);
  if (!token) throw sesionInvalida();
  const sesion = verificarSesion(token);
  solicitud.user = await obtenerIdentidad(sesion.sub);
  respuesta.locals.sessionExpiresAt = sesion.exp * 1000;
  protegerOrigen(solicitud, respuesta, siguiente);
};
