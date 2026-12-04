import { BadgeCheck, IdCard, Users, UserCheck } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { DriversClient } from "./drivers-client";

export const metadata = { title: "Drivers" };

export default async function DriversPage() {
  const user = await getCurrentUser();
  const now = new Date().getTime();

  const drivers = await prisma.driverProfile.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      user: {
        select: { id: true, name: true, email: true, phone: true, isActive: true, avatarUrl: true },
      },
      _count: { select: { trips: true } },
    },
  });

  const available = drivers.filter((driver) => driver.status === "AVAILABLE").length;
  const onTrip = drivers.filter((driver) => driver.status === "ON_TRIP").length;
  const expiring = drivers.filter(
    (driver) => new Date(driver.licenseExpiry).getTime() - now < 60 * 24 * 60 * 60 * 1000,
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Driver roster"
        description="Licences, contact details and duty status for every driver on the network."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total drivers" value={`${drivers.length}`} hint="Active driver profiles" icon={Users} tone="default" />
        <StatCard label="Available" value={`${available}`} hint="Ready to be assigned" icon={UserCheck} tone="emerald" />
        <StatCard label="On trip" value={`${onTrip}`} hint="Currently driving" icon={BadgeCheck} tone="sky" />
        <StatCard label="Licence expiry" value={`${expiring}`} hint="Expiring within 60 days" icon={IdCard} tone="amber" />
      </div>

      <DriversClient drivers={drivers} isAdmin={user?.role === "ADMIN"} now={now} />
    </div>
  );
}
