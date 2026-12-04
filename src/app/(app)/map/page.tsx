import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/shared/page-header";
import { LiveMapClient } from "./live-map-client";

export const metadata = { title: "Live map" };

export default async function MapPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const driverProfile =
    user.role === "DRIVER"
      ? await prisma.driverProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
      : null;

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

  const initialTrips = trips.map((trip) => ({
    id: trip.id,
    tripNumber: trip.tripNumber,
    status: trip.status,
    vehiclePlate: trip.vehicle.plateNumber,
    vehicleName: `${trip.vehicle.make} ${trip.vehicle.model}`,
    driverName: trip.driver.user.name,
    origin: { name: trip.originName, lat: trip.originLat, lng: trip.originLng },
    destination: {
      name: trip.destinationName,
      lat: trip.destinationLat,
      lng: trip.destinationLng,
    },
    current: { lat: trip.currentLat ?? trip.originLat, lng: trip.currentLng ?? trip.originLng },
    speedKph: trip.locations[0]?.speedKph ?? 0,
    lastPingAt: trip.locations[0]?.recordedAt?.toISOString() ?? null,
    distanceKm: trip.distanceKm,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live fleet map"
        description="Real GPS positions for every in-progress trip. The map refreshes automatically every 30 seconds."
      />
      <LiveMapClient initialTrips={initialTrips} role={user.role} />
    </div>
  );
}
