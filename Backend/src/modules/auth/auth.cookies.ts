import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env";
import { DURACION_TOKEN_SEGUNDOS } from "./auth.tokens";

export const COOKIE_SESION = env.NODE_ENV === "production" ? "__Host-barberos-session" : "barberos-session";
export function opcionesCookie(): CookieOptions {
  return { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "lax", path: "/" };
}
export function guardarCookie(res: Response, token: string) {
  res.cookie(COOKIE_SESION, token, { ...opcionesCookie(), maxAge: DURACION_TOKEN_SEGUNDOS * 1000 });
}
export function eliminarCookie(res: Response) { res.clearCookie(COOKIE_SESION, opcionesCookie()); }
export function leerCookie(req: Request): string | undefined {
  const values = (req.headers.cookie ?? "").split(";").map((part) => part.trim())
    .filter((part) => part.startsWith(COOKIE_SESION + "="));
  if (values.length !== 1) return undefined;
  const value = values[0]!.slice(COOKIE_SESION.length + 1);
  return value.length <= 4096 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value) ? value : undefined;
}
