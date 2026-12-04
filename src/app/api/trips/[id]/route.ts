import { Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { findTripForUser } from "@/lib/trip-access";
import { tripUpdateSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { id } = await params;
  const access = await findTripForUser(id, auth.session);
  if (access.error === "not_found") return jsonError("Trip not found.", 404);
  if (access.error === "forbidden") return jsonError("Forbidden", 403);

  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      vehicle: true,
      driver: { include: { user: { select: { id: true, name: true, email: true, phone: true } } } },
      createdBy: { select: { id: true, name: true } },
      locations: { orderBy: { recordedAt: "desc" }, take: 20 },
      deliveryProof: true,
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: { changedBy: { select: { name: true } } },
      },
      fuelLogs: { orderBy: { logDate: "desc" } },
    },
  });

  if (!trip) return jsonError("Trip not found.", 404);
  return jsonOk(trip);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const payload = await parseBody(request, tripUpdateSchema);
    const existing = await prisma.trip.findUnique({ where: { id } });
    if (!existing) return jsonError("Trip not found.", 404);

    if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
      return jsonError("Completed or cancelled trips can no longer be edited.", 409);
    }

    const trip = await prisma.trip.update({
      where: { id },
      data: {
        originName: payload.originName,
        originAddress: payload.originAddress,
        originLat: payload.originLat,
        originLng: payload.originLng,
        destinationName: payload.destinationName,
        destinationAddress: payload.destinationAddress,
        destinationLat: payload.destinationLat,
        destinationLng: payload.destinationLng,
        scheduledStart: payload.scheduledStart,
        distanceKm: payload.distanceKm,
        cargoDescription: payload.cargoDescription,
        cargoWeightKg: payload.cargoWeightKg,
        notes: payload.notes,
      },
    });

    return jsonOk(trip);
  } catch (error) {
    return handleApiError(error);
  }
}
