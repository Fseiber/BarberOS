import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../shared/db/connection";
import type {
  DatosActualizarServicio,
  DatosCrearServicio,
  PaginacionServicios,
} from "./services.schemas";

type CodigoErrorServicios = "SERVICIO_NO_ENCONTRADO" | "NOMBRE_SERVICIO_DUPLICADO";

export class ErrorServicios extends Error {
  constructor(public readonly codigo: CodigoErrorServicios, mensaje: string) {
    super(mensaje);
    this.name = "ErrorServicios";
  }
}

const camposPublicosServicio = {
  id: true,
  name: true,
  description: true,
  price: true,
  durationMin: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ServiceSelect;

type ServicioPublico = Prisma.ServiceGetPayload<{ select: typeof camposPublicosServicio }>;

function serializarServicio(servicio: ServicioPublico) {
  return { ...servicio, price: servicio.price.toFixed(2) };
}

function traducirErrorPrisma(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        throw new ErrorServicios(
          "NOMBRE_SERVICIO_DUPLICADO",
          "Ya existe un servicio con ese nombre.",
        );
      case "P2025":
        throw new ErrorServicios(
          "SERVICIO_NO_ENCONTRADO",
          "Servicio inexistente o desactivado.",
        );
    }
  }
  throw error;
}

export async function listarServicios({ pagina, limite, estado }: PaginacionServicios) {
  const where: Prisma.ServiceWhereInput = estado === "todos" ? {} : { active: estado === "activos" };
  const [servicios, total] = await prisma.$transaction([
    prisma.service.findMany({
      where,
      select: camposPublicosServicio,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (pagina - 1) * limite,
      take: limite,
    }),
    prisma.service.count({ where }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

  return {
    datos: servicios.map(serializarServicio),
    paginacion: { pagina, limite, total, totalPaginas: Math.ceil(total / limite) },
  };
}

export async function obtenerServicio(id: string) {
  const servicio = await prisma.service.findFirst({
    where: { id, active: true },
    select: camposPublicosServicio,
  });

  if (!servicio) {
    throw new ErrorServicios("SERVICIO_NO_ENCONTRADO", "Servicio inexistente o desactivado.");
  }
  return serializarServicio(servicio);
}

export async function crearServicio(datos: DatosCrearServicio) {
  try {
    const servicio = await prisma.service.create({
      data: {
        name: datos.name,
        description: datos.description ?? null,
        price: new Prisma.Decimal(datos.price),
        durationMin: datos.durationMin,
      },
      select: camposPublicosServicio,
    });
    return serializarServicio(servicio);
  } catch (error) {
    traducirErrorPrisma(error);
  }
}

export async function actualizarServicio(id: string, datos: DatosActualizarServicio) {
  const cambios: Prisma.ServiceUpdateInput = {};
  if (datos.name !== undefined) cambios.name = datos.name;
  if (datos.description !== undefined) cambios.description = datos.description;
  if (datos.price !== undefined) cambios.price = new Prisma.Decimal(datos.price);
  if (datos.durationMin !== undefined) cambios.durationMin = datos.durationMin;

  try {
    const servicio = await prisma.service.update({
      where: { id, active: true },
      data: cambios,
      select: camposPublicosServicio,
    });
    return serializarServicio(servicio);
  } catch (error) {
    traducirErrorPrisma(error);
  }
}

export async function desactivarServicio(id: string) {
  try {
    await prisma.service.update({
      where: { id, active: true },
      data: { active: false },
      select: { id: true },
    });
  } catch (error) {
    traducirErrorPrisma(error);
  }
}

export async function reactivarServicio(id: string) {
  try {
    const servicio = await prisma.service.update({
      where: { id, active: false },
      data: { active: true },
      select: camposPublicosServicio,
    });
    return serializarServicio(servicio);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ErrorServicios("SERVICIO_NO_ENCONTRADO", "Servicio inexistente o ya activo.");
    }
    traducirErrorPrisma(error);
  }
}
