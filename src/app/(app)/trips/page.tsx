import { Route, Clock, CheckCircle2, CircleSlash } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { PAKISTAN_CITIES } from "@/lib/constants";
import { TripsClient } from "./trips-client";

export const metadata = { title: "Trips" };

export default async function TripsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const driverProfile =
    user.role === "DRIVER"
      ? await prisma.driverProfile.findUnique({ where: { userId: user.id } })
      : null;

  const [trips, vehicles, drivers] = await Promise.all([
    prisma.trip.findMany({
      where: driverProfile ? { driverId: driverProfile.id } : undefined,
      orderBy: { scheduledStart: "desc" },
      take: 200,
      include: {
        vehicle: { select: { plateNumber: true, make: true, model: true } },
        driver: { select: { id: true, user: { select: { name: true } } } },
      },
    }),
    user.role === "DRIVER"
      ? Promise.resolve([])
      : prisma.vehicle.findMany({
          where: { status: "AVAILABLE" },
          orderBy: { plateNumber: "asc" },
          select: {
            id: true,
            plateNumber: true,
            make: true,
            model: true,
            capacityKg: true,
            type: true,
          },
        }),
    user.role === "DRIVER"
      ? Promise.resolve([])
      : prisma.driverProfile.findMany({
          where: { status: "AVAILABLE", user: { isActive: true } },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            licenseNumber: true,
            user: { select: { name: true } },
          },
        }),
  ]);

  const active = trips.filter((trip) => trip.status === "IN_PROGRESS").length;
  const scheduled = trips.filter((trip) => trip.status === "SCHEDULED").length;
  const completed = trips.filter((trip) => trip.status === "COMPLETED").length;
  const cancelled = trips.filter((trip) => trip.status === "CANCELLED").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.role === "DRIVER" ? "My trips" : "Trips & dispatch"}
        description={
          user.role === "DRIVER"
            ? "Your assignments, routes and delivery milestones."
            : "Plan dispatches, balance fleet capacity and keep every delivery moving."
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active now" value={`${active}`} hint="Trips on the road" icon={Route} tone="sky" />
        <StatCard label="Scheduled" value={`${scheduled}`} hint="Upcoming dispatches" icon={Clock} tone="amber" />
        <StatCard label="Completed" value={`${completed}`} hint="Delivered successfully" icon={CheckCircle2} tone="emerald" />
        <StatCard label="Cancelled" value={`${cancelled}`} hint="Closed without delivery" icon={CircleSlash} tone="rose" />
      </div>

      <TripsClient
        trips={trips}
        vehicles={vehicles}
        drivers={drivers}
        cities={PAKISTAN_CITIES}
        role={user.role}
      />
    </div>
  );
}
