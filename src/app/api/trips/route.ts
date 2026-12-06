import { Prisma, Role, TripStatus } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { tripSchema } from "@/lib/validators";

const ACTIVE_STATUSES: TripStatus[] = ["SCHEDULED", "IN_PROGRESS"];

export async function GET(request: Request) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();
  const status = searchParams.get("status");
  const driverId = searchParams.get("driverId");
  const vehicleId = searchParams.get("vehicleId");

  const where: Prisma.TripWhereInput = {};

  if (auth.session.role === Role.DRIVER) {
    const profile = await prisma.driverProfile.findUnique({
      where: { userId: auth.session.id },
      select: { id: true },
    });
    if (!profile) return jsonOk({ items: [] });
    where.driverId = profile.id;
  } else if (driverId) {
    where.driverId = driverId;
  }

  if (vehicleId) where.vehicleId = vehicleId;
  if (status && status !== "ALL") where.status = status as TripStatus;

  if (search) {
    where.OR = [
      { tripNumber: { contains: search, mode: "insensitive" } },
      { originName: { contains: search, mode: "insensitive" } },
      { destinationName: { contains: search, mode: "insensitive" } },
      { vehicle: { plateNumber: { contains: search, mode: "insensitive" } } },
      { driver: { user: { name: { contains: search, mode: "insensitive" } } } },
    ];
  }

  const trips = await prisma.trip.findMany({
    where,
    orderBy: { scheduledStart: "desc" },
    take: 200,
    include: {
      vehicle: {
        select: { id: true, plateNumber: true, make: true, model: true, type: true },
      },
      driver: {
        select: {
          id: true,
          phone: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
      locations: { orderBy: { recordedAt: "desc" }, take: 1 },
      _count: { select: { statusHistory: true } },
    },
  });

  return jsonOk({ items: trips });
}

async function nextTripNumber() {
  const year = new Date().getFullYear();
  const count = await prisma.trip.count({
    where: { tripNumber: { startsWith: `TRP-${year}-` } },
  });

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `TRP-${year}-${String(count + 1 + attempt).padStart(3, "0")}`;
    const exists = await prisma.trip.findUnique({
      where: { tripNumber: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  return `TRP-${year}-${Date.now().toString().slice(-5)}`;
}

export async function POST(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, tripSchema);

    const [vehicle, driver] = await Promise.all([
      prisma.vehicle.findUnique({ where: { id: payload.vehicleId } }),
      prisma.driverProfile.findUnique({
        where: { id: payload.driverId },
        include: { user: { select: { id: true, name: true } } },
      }),
    ]);

    if (!vehicle) return jsonError("Selected vehicle was not found.", 404);
    if (!driver) return jsonError("Selected driver was not found.", 404);

    if (vehicle.status === "OUT_OF_SERVICE" || vehicle.status === "MAINTENANCE") {
      return jsonError("This vehicle is not available for dispatch.", 409);
    }
    if (driver.status === "INACTIVE" || driver.status === "ON_LEAVE") {
      return jsonError("This driver is not available for dispatch.", 409);
    }

    const windowStart = new Date(payload.scheduledStart.getTime() - 12 * 60 * 60 * 1000);
    const windowEnd = new Date(payload.scheduledStart.getTime() + 12 * 60 * 60 * 1000);

    const conflict = await prisma.trip.findFirst({
      where: {
        status: { in: ACTIVE_STATUSES },
        scheduledStart: { gte: windowStart, lte: windowEnd },
        OR: [{ vehicleId: payload.vehicleId }, { driverId: payload.driverId }],
      },
      select: { tripNumber: true },
    });

    if (conflict) {
      return jsonError(
        `A dispatch window conflict exists with ${conflict.tripNumber}. Choose another vehicle, driver or time.`,
        409,
      );
    }

    const tripNumber = await nextTripNumber();

    const trip = await transaction(async (tx) => {
      const created = await tx.trip.create({
        data: {
          tripNumber,
          vehicleId: payload.vehicleId,
          driverId: payload.driverId,
          createdById: auth.session.id,
          originName: payload.originName,
          originAddress: payload.originAddress,
          originLat: payload.originLat,
          originLng: payload.originLng,
          destinationName: payload.destinationName,
          destinationAddress: payload.destinationAddress,
          destinationLat: payload.destinationLat,
          destinationLng: payload.destinationLng,
          currentLat: payload.originLat,
          currentLng: payload.originLng,
          status: "SCHEDULED",
          scheduledStart: payload.scheduledStart,
          distanceKm: payload.distanceKm,
          cargoDescription: payload.cargoDescription,
          cargoWeightKg: payload.cargoWeightKg,
          notes: payload.notes,
        },
        include: {
          vehicle: { select: { plateNumber: true } },
          driver: { select: { user: { select: { name: true } } } },
        },
      });

      await tx.tripStatusHistory.create({
        data: {
          tripId: created.id,
          status: "SCHEDULED",
          changedById: auth.session.id,
          note: "Trip created and scheduled.",
        },
      });

      await tx.notification.create({
        data: {
          userId: driver.user.id,
          type: "TRIP_ASSIGNED",
          title: "New trip assigned",
          message: `You are assigned to ${tripNumber} (${payload.originName} to ${payload.destinationName}).`,
          link: `/trips/${created.id}`,
        },
      });

      return created;
    });

    return jsonOk(trip, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
