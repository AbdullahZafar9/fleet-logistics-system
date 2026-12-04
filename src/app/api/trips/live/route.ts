import { Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function GET() {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const driverProfile =
    auth.session.role === Role.DRIVER
      ? await prisma.driverProfile.findUnique({
          where: { userId: auth.session.id },
          select: { id: true },
        })
      : null;

  if (auth.session.role === Role.DRIVER && !driverProfile) {
    return jsonOk({ items: [] });
  }

  const trips = await prisma.trip.findMany({
    where: {
      status: "IN_PROGRESS",
      ...(driverProfile ? { driverId: driverProfile.id } : {}),
    },
    orderBy: { scheduledStart: "desc" },
    include: {
      vehicle: { select: { plateNumber: true, make: true, model: true } },
      driver: { select: { user: { select: { name: true } } } },
      locations: { orderBy: { recordedAt: "desc" }, take: 1 },
    },
  });

  return jsonOk({
    items: trips.map((trip) => ({
      id: trip.id,
      tripNumber: trip.tripNumber,
      status: trip.status,
      vehicle: trip.vehicle,
      driverName: trip.driver.user.name,
      origin: {
        name: trip.originName,
        lat: trip.originLat,
        lng: trip.originLng,
      },
      destination: {
        name: trip.destinationName,
        lat: trip.destinationLat,
        lng: trip.destinationLng,
      },
      current: {
        lat: trip.currentLat ?? trip.originLat,
        lng: trip.currentLng ?? trip.originLng,
      },
      speedKph: trip.locations[0]?.speedKph ?? 0,
      lastPingAt: trip.locations[0]?.recordedAt ?? trip.updatedAt,
      distanceKm: trip.distanceKm,
      cargo: trip.cargoDescription,
    })),
  });
}
