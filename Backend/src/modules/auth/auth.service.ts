import { randomBytes } from "node:crypto";
import { hashPassword, verifyPassword } from "./passwords";
import { Prisma } from "../../generated/prisma/client";
import { ErrorAutenticacion } from "./auth.errors";
import type { DatosRegistro } from "./auth.schemas";
import { prisma } from "../../shared/db/connection";
import { credencialesInvalidas, sesionInvalida } from "./auth.errors";
import { esquemaRol, type DatosLogin } from "./auth.schemas";
import { generarToken, DURACION_TOKEN_SEGUNDOS } from "./auth.tokens";

const camposIdentidad = {
  id: true,
  name: true,
  surname: true,
  email: true,
  phone: true,
  enabled: true,
  roleId: true,
  role: { select: { id: true, name: true } },
} as const;

export type IdentidadUsuario = {
  id: string;
  name: string;
  surname: string;
  email: string;
  phone: string | null;
  enabled: boolean;
  roleId: string;
  role: { id: string; name: import("./auth.schemas").Rol };
};

let hashAuxiliar: Promise<string> | undefined;
function obtenerHashAuxiliar() {
  hashAuxiliar ??= hashPassword(randomBytes(32).toString("hex"));
  return hashAuxiliar;
}

export async function iniciarSesion(datos: DatosLogin) {
  const usuario = await prisma.user.findUnique({
    where: { email: datos.email },
    select: { ...camposIdentidad, passwordHash: true },
  });
  // Verificar también cuando no existe la cuenta reduce diferencias evidentes de tiempo.
  const hashGuardado = usuario?.passwordHash ?? await obtenerHashAuxiliar();
  const coincide = await verifyPassword(hashGuardado, datos.password);
  if (!usuario || !coincide || !usuario.enabled
    || !["ADMIN", "BARBER", "CLIENT"].includes(usuario.role.name)) {
    throw credencialesInvalidas();
  }
  const { passwordHash: _hash, ...identidad } = usuario;
  return {
    accessToken: generarToken(usuario.id),
    tokenType: "Bearer",
    expiresIn: DURACION_TOKEN_SEGUNDOS,
    usuario: identidad,
  };
}

export async function registrarCliente(datos: DatosRegistro) {
  const role = await prisma.role.findUnique({ where: { name: "CLIENT" }, select: { id: true } });
  if (!role) throw new Error("Falta el rol CLIENT");
  const passwordHash = await hashPassword(datos.password);
  try {
    const usuario = await prisma.user.create({ data: {
      name: datos.name, surname: datos.surname, email: datos.email,
      phone: datos.phone ?? null, roleId: role.id, passwordHash,
    }, select: camposIdentidad });
    return { accessToken: generarToken(usuario.id), expiresIn: DURACION_TOKEN_SEGUNDOS, usuario };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ErrorAutenticacion("REGISTRO_NO_DISPONIBLE", 409, "No se pudo registrar ese correo. Si ya tenés una cuenta, iniciá sesión.");
    }
    throw error;
  }
}

export async function obtenerIdentidad(id: string): Promise<IdentidadUsuario> {
  const usuario = await prisma.user.findUnique({
    where: { id },
    select: camposIdentidad,
  });
  if (!usuario || !usuario.enabled) throw sesionInvalida();
  const rol = esquemaRol.safeParse(usuario.role.name);
  if (!rol.success) throw sesionInvalida();
  return { ...usuario, role: { ...usuario.role, name: rol.data } };
}
