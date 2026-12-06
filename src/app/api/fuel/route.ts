import { Prisma, Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { fuelLogSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const vehicleId = searchParams.get("vehicleId");
  const tripId = searchParams.get("tripId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const where: Prisma.FuelLogWhereInput = {};

  if (auth.session.role === Role.DRIVER) {
    where.createdById = auth.session.id;
  }

  if (vehicleId) where.vehicleId = vehicleId;
  if (tripId) where.tripId = tripId;

  if (from || to) {
    where.logDate = {};
    if (from) where.logDate.gte = new Date(from);
    if (to) where.logDate.lte = new Date(to);
  }

  const logs = await prisma.fuelLog.findMany({
    where,
    orderBy: { logDate: "desc" },
    take: 200,
    include: {
      vehicle: { select: { plateNumber: true, make: true, model: true } },
      trip: { select: { tripNumber: true, originName: true, destinationName: true } },
      createdBy: { select: { name: true } },
    },
  });

  const totals = logs.reduce(
    (acc, log) => ({
      liters: acc.liters + log.liters,
      cost: acc.cost + log.totalCost,
    }),
    { liters: 0, cost: 0 },
  );

  return jsonOk({ items: logs, totals });
}

export async function POST(request: Request) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, fuelLogSchema);

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: payload.vehicleId },
      select: { id: true, odometerKm: true, plateNumber: true },
    });

    if (!vehicle) return jsonError("Vehicle not found.", 404);

    if (payload.tripId) {
      const trip = await prisma.trip.findUnique({
        where: { id: payload.tripId },
        include: { driver: { select: { userId: true } } },
      });

      if (!trip) return jsonError("Trip not found.", 404);
      if (trip.vehicleId !== payload.vehicleId) {
        return jsonError("The selected trip belongs to a different vehicle.", 409);
      }
      if (auth.session.role === Role.DRIVER && trip.driver.userId !== auth.session.id) {
        return jsonError("You can only log fuel against your own trips.", 403);
      }
    }

    const totalCost = Math.round(payload.liters * payload.pricePerLiter * 100) / 100;

    const log = await transaction(async (tx) => {
      const created = await tx.fuelLog.create({
        data: {
          vehicleId: payload.vehicleId,
          tripId: payload.tripId,
          createdById: auth.session.id,
          logDate: payload.logDate,
          liters: payload.liters,
          pricePerLiter: payload.pricePerLiter,
          totalCost,
          odometerKm: payload.odometerKm,
          stationName: payload.stationName,
          notes: payload.notes,
        },
        include: { vehicle: { select: { plateNumber: true } } },
      });

      if (payload.odometerKm > vehicle.odometerKm) {
        await tx.vehicle.update({
          where: { id: payload.vehicleId },
          data: { odometerKm: payload.odometerKm },
        });
      }

      return created;
    });

    return jsonOk(log, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
