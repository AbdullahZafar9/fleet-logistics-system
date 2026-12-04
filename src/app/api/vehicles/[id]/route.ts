import { Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { vehicleUpdateSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { id } = await params;
  const vehicle = await prisma.vehicle.findUnique({
    where: { id },
    include: {
      trips: {
        orderBy: { scheduledStart: "desc" },
        take: 10,
        include: { driver: { include: { user: { select: { name: true } } } } },
      },
      fuelLogs: { orderBy: { logDate: "desc" }, take: 10 },
      maintenance: { orderBy: { scheduledDate: "desc" }, take: 10 },
    },
  });

  if (!vehicle) return jsonError("Vehicle not found.", 404);
  return jsonOk(vehicle);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const payload = await parseBody(request, vehicleUpdateSchema);
    const vehicle = await prisma.vehicle.update({ where: { id }, data: payload });
    return jsonOk(vehicle);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN]);
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const activeTrips = await prisma.trip.count({
      where: { vehicleId: id, status: { in: ["SCHEDULED", "IN_PROGRESS"] } },
    });

    if (activeTrips > 0) {
      return jsonError("This vehicle has scheduled or active trips and cannot be deleted.", 409);
    }

    await prisma.vehicle.delete({ where: { id } });
    return jsonOk({ success: true });
  } catch (error) {
    return handleApiError(error);
  }
}
