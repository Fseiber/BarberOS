import { hash, compare } from "bcryptjs";
import { verify } from "argon2";
import { z } from "zod";

export const esquemaContrasenaNueva = z.string().min(12).max(128)
  .refine((value) => value.trim().length > 0, "La contraseña no puede contener únicamente espacios.")
  .superRefine((value, ctx) => {
    if (Buffer.byteLength(value, "utf8") > 72) ctx.addIssue({
      code: "too_big", origin: "string", maximum: 72, inclusive: true,
      message: "La contraseña no puede superar 72 bytes UTF-8.",
    });
  });

export function hashPassword(value: string) {
  return hash(esquemaContrasenaNueva.parse(value), 12);
}

export async function verifyPassword(stored: string, value: string) {
  try {
    if (stored.startsWith("$argon2id$")) return await verify(stored, value);
    if (/^\$2[aby]\$/.test(stored) && Buffer.byteLength(value, "utf8") <= 72) return await compare(value, stored);
    return false;
  } catch { return false; }
}
