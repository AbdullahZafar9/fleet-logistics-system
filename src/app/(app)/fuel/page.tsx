import { Droplets, Fuel, ReceiptText, TrendingUp } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatCurrency, formatNumber } from "@/lib/format";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { FuelClient } from "./fuel-client";

export const metadata = { title: "Fuel logs" };

export default async function FuelPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const driverProfile =
    user.role === "DRIVER"
      ? await prisma.driverProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
      : null;

  const [logs, vehicles, trips] = await Promise.all([
    prisma.fuelLog.findMany({
      where: driverProfile ? { createdById: user.id } : undefined,
      orderBy: { logDate: "desc" },
      take: 200,
      include: {
        vehicle: { select: { plateNumber: true, make: true, model: true } },
        trip: { select: { tripNumber: true, originName: true, destinationName: true } },
        createdBy: { select: { name: true } },
      },
    }),
    prisma.vehicle.findMany({
      orderBy: { plateNumber: "asc" },
      select: { id: true, plateNumber: true, make: true, model: true, odometerKm: true },
    }),
    prisma.trip.findMany({
      where: driverProfile
        ? { driverId: driverProfile.id }
        : { status: { in: ["SCHEDULED", "IN_PROGRESS", "COMPLETED"] } },
      orderBy: { scheduledStart: "desc" },
      take: 100,
      select: {
        id: true,
        tripNumber: true,
        vehicleId: true,
        originName: true,
        destinationName: true,
      },
    }),
  ]);

  const totalCost = logs.reduce((sum, log) => sum + log.totalCost, 0);
  const totalLitres = logs.reduce((sum, log) => sum + log.liters, 0);
  const averagePrice = totalLitres ? totalCost / totalLitres : 0;
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthCost = logs
    .filter((log) => new Date(log.logDate) >= monthStart)
    .reduce((sum, log) => sum + log.totalCost, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fuel logs"
        description="Record fill-ups, watch consumption and understand cost per litre across the fleet."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total fuel spend" value={formatCurrency(totalCost)} hint="All recorded fill-ups" icon={Fuel} tone="default" />
        <StatCard label="This month" value={formatCurrency(monthCost)} hint="Current calendar month" icon={TrendingUp} tone="amber" />
        <StatCard label="Litres logged" value={`${formatNumber(totalLitres)} L`} hint={`${logs.length} fill-ups`} icon={Droplets} tone="sky" />
        <StatCard label="Average price" value={`${formatCurrency(averagePrice)}/L`} hint="Across all stations" icon={ReceiptText} tone="emerald" />
      </div>

      <FuelClient
        logs={logs}
        vehicles={vehicles}
        trips={trips}
        role={user.role}
        currentUserId={user.id}
      />
    </div>
  );
}
