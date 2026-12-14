import type { RequestHandler } from "express";
import { env } from "../../config/env";
import { ErrorAutenticacion } from "../../modules/auth/auth.errors";

// Cabecera no simple + allowlist exacta; sin CORS cross-origin ni confianza en Host.
export const protegerOrigen: RequestHandler = (req, _res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("Origin");
  if (!origin || !env.AUTH_ALLOWED_ORIGINS.includes(origin) || req.get("X-BarberOS-CSRF") !== "1") {
    throw new ErrorAutenticacion("ORIGEN_INVALIDO", 403, "La solicitud no tiene un origen permitido o falta la protección CSRF.");
  }
  next();
};
