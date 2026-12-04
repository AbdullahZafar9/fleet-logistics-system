import { Prisma, Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { vehicleSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();
  const status = searchParams.get("status");
  const type = searchParams.get("type");

  const where: Prisma.VehicleWhereInput = {};

  if (search) {
    where.OR = [
      { plateNumber: { contains: search, mode: "insensitive" } },
      { make: { contains: search, mode: "insensitive" } },
      { model: { contains: search, mode: "insensitive" } },
    ];
  }
  if (status && status !== "ALL") where.status = status as Prisma.VehicleWhereInput["status"];
  if (type && type !== "ALL") where.type = type as Prisma.VehicleWhereInput["type"];

  const vehicles = await prisma.vehicle.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { trips: true, maintenance: true, fuelLogs: true } },
    },
  });

  return jsonOk({ items: vehicles });
}

export async function POST(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, vehicleSchema);
    const vehicle = await prisma.vehicle.create({ data: payload });
    return jsonOk(vehicle, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
