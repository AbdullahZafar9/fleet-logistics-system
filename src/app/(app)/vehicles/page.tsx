import { Truck, CheckCircle2, Wrench, CircleSlash } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { VehiclesClient } from "./vehicles-client";

export const metadata = { title: "Vehicles" };

export default async function VehiclesPage() {
  const user = await getCurrentUser();
  const now = new Date().getTime();
  const vehicles = await prisma.vehicle.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { trips: true, maintenance: true, fuelLogs: true } },
    },
  });

  const counts = {
    available: vehicles.filter((vehicle) => vehicle.status === "AVAILABLE").length,
    onTrip: vehicles.filter((vehicle) => vehicle.status === "ON_TRIP").length,
    maintenance: vehicles.filter((vehicle) => vehicle.status === "MAINTENANCE").length,
    outOfService: vehicles.filter((vehicle) => vehicle.status === "OUT_OF_SERVICE").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicle registry"
        description="Every truck, van and pickup in the fleet — with capacity, odometer and compliance details."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total fleet" value={`${vehicles.length}`} hint="Registered vehicles" icon={Truck} tone="default" />
        <StatCard label="Available" value={`${counts.available}`} hint="Ready for dispatch" icon={CheckCircle2} tone="emerald" />
        <StatCard label="In maintenance" value={`${counts.maintenance}`} hint="At workshop or scheduled" icon={Wrench} tone="amber" />
        <StatCard label="Out of service" value={`${counts.outOfService}`} hint="Needs attention" icon={CircleSlash} tone="rose" />
      </div>

      <VehiclesClient vehicles={vehicles} isAdmin={user?.role === "ADMIN"} now={now} />
    </div>
  );
}
