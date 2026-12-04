import { CalendarClock, CircleAlert, Wrench, CheckCircle2 } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatCurrency } from "@/lib/format";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import { MaintenanceClient } from "./maintenance-client";

export const metadata = { title: "Maintenance" };

export default async function MaintenancePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [records, vehicles] = await Promise.all([
    prisma.maintenance.findMany({
      orderBy: { scheduledDate: "desc" },
      take: 200,
      include: {
        vehicle: { select: { plateNumber: true, make: true, model: true, odometerKm: true } },
        createdBy: { select: { name: true } },
      },
    }),
    prisma.vehicle.findMany({
      orderBy: { plateNumber: "asc" },
      select: { id: true, plateNumber: true, make: true, model: true, odometerKm: true },
    }),
  ]);

  const now = new Date();
  const overdue = records.filter(
    (record) =>
      record.status === "OVERDUE" ||
      (record.status === "SCHEDULED" && new Date(record.scheduledDate) < now),
  ).length;
  const inProgress = records.filter((record) => record.status === "IN_PROGRESS").length;
  const scheduled = records.filter((record) => record.status === "SCHEDULED").length;
  const completedCost = records
    .filter((record) => record.status === "COMPLETED")
    .reduce((sum, record) => sum + (record.cost ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance & service"
        description="Preventive schedules, repairs and vendor costs — with automatic vehicle availability updates."
      />

      {overdue > 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-gradient-to-r from-rose-50 to-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="rounded-lg bg-rose-100 p-2 text-rose-600">
              <CircleAlert className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-rose-900">
                {overdue} service {overdue === 1 ? "job is" : "jobs are"} overdue or past schedule
              </p>
              <p className="text-xs text-rose-700/80">
                Vehicles in maintenance are excluded from dispatch until marked complete.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-rose-600 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
            Action required
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Overdue jobs" value={`${overdue}`} hint="Past their scheduled date" icon={CircleAlert} tone="rose" />
        <StatCard label="Scheduled" value={`${scheduled}`} hint="Upcoming service windows" icon={CalendarClock} tone="amber" />
        <StatCard label="In workshop" value={`${inProgress}`} hint="Vehicles currently off-road" icon={Wrench} tone="sky" />
        <StatCard label="Completed spend" value={formatCurrency(completedCost)} hint="Historical maintenance cost" icon={CheckCircle2} tone="emerald" />
      </div>

      <MaintenanceClient
        records={records}
        vehicles={vehicles}
        isAdmin={user.role === "ADMIN"}
      />
    </div>
  );
}
