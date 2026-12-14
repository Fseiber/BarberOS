import type { Request, RequestHandler, Response } from "express";
import { esquemaLogin, esquemaRegistro, opcionesValidacion } from "./auth.schemas";
import { guardarCookie, eliminarCookie } from "./auth.cookies";
import * as servicioAutenticacion from "./auth.service";
import { sesionInvalida } from "./auth.errors";

export const validarCredenciales: RequestHandler = (solicitud, respuesta, siguiente) => {
  respuesta.locals.credenciales = esquemaLogin.parse(solicitud.body, opcionesValidacion);
  siguiente();
};

export async function login(_solicitud: Request, respuesta: Response) {
  const datos = esquemaLogin.parse(respuesta.locals.credenciales, opcionesValidacion);
  const resultado = await servicioAutenticacion.iniciarSesion(datos);
  guardarCookie(respuesta, resultado.accessToken);
  respuesta.set("Cache-Control", "no-store").status(200).json({ datos: {
    usuario: resultado.usuario, expiresIn: resultado.expiresIn,
  } });
}

export async function registro(solicitud: Request, respuesta: Response) {
  const datos = esquemaRegistro.parse(solicitud.body, opcionesValidacion);
  const resultado = await servicioAutenticacion.registrarCliente(datos);
  guardarCookie(respuesta, resultado.accessToken);
  respuesta.set("Cache-Control", "no-store").status(201).json({ datos: {
    usuario: resultado.usuario, expiresIn: resultado.expiresIn,
  } });
}

export function logout(_solicitud: Request, respuesta: Response) {
  eliminarCookie(respuesta);
  respuesta.set("Cache-Control", "no-store").status(204).end();
}

export function consultarIdentidad(solicitud: Request, respuesta: Response) {
  if (!solicitud.user) throw sesionInvalida();
  respuesta.set("Cache-Control", "no-store").status(200).json({ datos: solicitud.user,
    expiresAt: respuesta.locals.sessionExpiresAt });
}
