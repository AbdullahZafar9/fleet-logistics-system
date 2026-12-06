import { Prisma, Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { maintenanceSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const vehicleId = searchParams.get("vehicleId");

  const where: Prisma.MaintenanceWhereInput = {};
  if (status && status !== "ALL") where.status = status as Prisma.MaintenanceWhereInput["status"];
  if (vehicleId) where.vehicleId = vehicleId;

  const items = await prisma.maintenance.findMany({
    where,
    orderBy: { scheduledDate: "desc" },
    take: 200,
    include: {
      vehicle: { select: { plateNumber: true, make: true, model: true, odometerKm: true } },
      createdBy: { select: { name: true } },
    },
  });

  return jsonOk({ items });
}

export async function POST(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, maintenanceSchema);

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: payload.vehicleId },
      select: { id: true, status: true },
    });

    if (!vehicle) return jsonError("Vehicle not found.", 404);

    const item = await transaction(async (tx) => {
      const created = await tx.maintenance.create({
        data: {
          vehicleId: payload.vehicleId,
          createdById: auth.session.id,
          type: payload.type,
          description: payload.description,
          scheduledDate: payload.scheduledDate,
          cost: payload.cost,
          vendor: payload.vendor,
          odometerKm: payload.odometerKm,
          status: payload.status,
          notes: payload.notes,
        },
        include: { vehicle: { select: { plateNumber: true } } },
      });

      if (payload.status === "IN_PROGRESS" && vehicle.status !== "OUT_OF_SERVICE") {
        await tx.vehicle.update({
          where: { id: payload.vehicleId },
          data: { status: "MAINTENANCE" },
        });
      }

      return created;
    });

    return jsonOk(item, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
