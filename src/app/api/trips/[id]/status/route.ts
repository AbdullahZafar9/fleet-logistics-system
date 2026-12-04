import { Role, TripStatus } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { findTripForUser } from "@/lib/trip-access";
import { tripStatusSchema } from "@/lib/validators";

const ALLOWED: Record<TripStatus, TripStatus[]> = {
  SCHEDULED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { id } = await params;
  const access = await findTripForUser(id, auth.session);
  if (access.error === "not_found") return jsonError("Trip not found.", 404);
  if (access.error === "forbidden") return jsonError("Forbidden", 403);

  try {
    const payload = await parseBody(request, tripStatusSchema);
    const trip = access.trip;
    const nextStatus = payload.status;

    if (!ALLOWED[trip.status].includes(nextStatus)) {
      return jsonError(
        `A ${trip.status.toLowerCase()} trip cannot be moved to ${nextStatus.toLowerCase()}.`,
        409,
      );
    }

    if (auth.session.role === Role.DRIVER) {
      if (nextStatus !== "IN_PROGRESS" && nextStatus !== "COMPLETED") {
        return jsonError("Drivers can only start or complete their assigned trips.", 403);
      }
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const data: {
        status: TripStatus;
        startedAt?: Date;
        completedAt?: Date;
        currentLat?: number;
        currentLng?: number;
      } = { status: nextStatus };

      if (nextStatus === "IN_PROGRESS") {
        data.startedAt = trip.startedAt ?? now;
        data.currentLat = trip.currentLat ?? trip.originLat;
        data.currentLng = trip.currentLng ?? trip.originLng;

        await tx.vehicle.update({
          where: { id: trip.vehicleId },
          data: { status: "ON_TRIP" },
        });
        await tx.driverProfile.update({
          where: { id: trip.driverId },
          data: { status: "ON_TRIP" },
        });
      }

      if (nextStatus === "COMPLETED") {
        data.completedAt = now;
        data.currentLat = trip.destinationLat;
        data.currentLng = trip.destinationLng;

        await tx.vehicle.update({
          where: { id: trip.vehicleId },
          data: { status: "AVAILABLE" },
        });
        await tx.driverProfile.update({
          where: { id: trip.driverId },
          data: { status: "AVAILABLE" },
        });
      }

      if (nextStatus === "CANCELLED") {
        await tx.vehicle.update({
          where: { id: trip.vehicleId },
          data: { status: "AVAILABLE" },
        });
        await tx.driverProfile.update({
          where: { id: trip.driverId },
          data: { status: "AVAILABLE" },
        });
      }

      const updatedTrip = await tx.trip.update({
        where: { id: trip.id },
        data,
      });

      await tx.tripStatusHistory.create({
        data: {
          tripId: trip.id,
          status: nextStatus,
          changedById: auth.session.id,
          note:
            payload.note ??
            (nextStatus === "IN_PROGRESS"
              ? "Trip started."
              : nextStatus === "COMPLETED"
                ? "Trip completed."
                : "Trip cancelled."),
        },
      });

      if (nextStatus === "COMPLETED") {
        await tx.deliveryProof.upsert({
          where: { tripId: trip.id },
          update: {},
          create: {
            tripId: trip.id,
            recipientName: payload.recipientName ?? "Consignee",
            recipientPhone: payload.recipientPhone,
            deliveredAt: now,
            notes: payload.proofNotes ?? "Delivered and confirmed by the driver.",
          },
        });
      }

      const notifyUserIds = new Set<string>([trip.createdById, access.trip.driver.userId]);
      notifyUserIds.delete(auth.session.id);

      if (notifyUserIds.size > 0) {
        await tx.notification.createMany({
          data: Array.from(notifyUserIds).map((userId) => ({
            userId,
            type: "TRIP_STATUS" as const,
            title: `Trip ${nextStatus.toLowerCase().replace("_", " ")}`,
            message: `${trip.tripNumber} (${trip.originName} to ${trip.destinationName}) is now ${nextStatus
              .toLowerCase()
              .replace("_", " ")}.`,
            link: `/trips/${trip.id}`,
          })),
        });
      }

      return updatedTrip;
    });

    return jsonOk(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
