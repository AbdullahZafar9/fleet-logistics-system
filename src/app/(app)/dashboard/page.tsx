import Link from "next/link";
import { format, startOfMonth, subMonths } from "date-fns";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CircleAlert,
  Clock,
  Fuel,
  MapPinned,
  Route,
  Truck,
  Users,
  Wrench,
} from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatCurrency, formatDate, formatDateTime, formatNumber, timeAgo, TRIP_STATUS_META } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import {
  DriverDistanceChart,
  FleetStatusChart,
  FuelSpendChart,
  TripsTrendChart,
} from "@/components/dashboard/dashboard-charts";

const MONTHS_BACK = 5;

function monthKeys() {
  const now = new Date();
  return Array.from({ length: MONTHS_BACK + 1 }, (_, index) => {
    const date = subMonths(now, MONTHS_BACK - index);
    return { key: format(date, "yyyy-MM"), label: format(date, "MMM"), date };
  });
}

function tripStatusMeta(status: string) {
  return TRIP_STATUS_META[status] ?? { label: status, className: "" };
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  if (user.role === "DRIVER") {
    return <DriverDashboard userId={user.id} name={user.name} />;
  }

  const now = new Date();
  const rangeStart = startOfMonth(subMonths(now, MONTHS_BACK));
  const monthStart = startOfMonth(now);

  const [vehicles, drivers, trips, fuelLogs, maintenance] = await Promise.all([
    prisma.vehicle.findMany({ select: { id: true, status: true } }),
    prisma.driverProfile.findMany({
      select: { id: true, status: true, user: { select: { name: true } } },
    }),
    prisma.trip.findMany({
      where: { scheduledStart: { gte: rangeStart } },
      include: {
        vehicle: { select: { plateNumber: true, make: true, model: true } },
        driver: { select: { user: { select: { name: true } } } },
      },
      orderBy: { scheduledStart: "desc" },
    }),
    prisma.fuelLog.findMany({
      where: { logDate: { gte: rangeStart } },
      select: { logDate: true, totalCost: true, liters: true },
    }),
    prisma.maintenance.findMany({
      where: { status: { in: ["SCHEDULED", "IN_PROGRESS", "OVERDUE"] } },
      include: { vehicle: { select: { plateNumber: true, make: true, model: true } } },
      orderBy: { scheduledDate: "asc" },
      take: 6,
    }),
  ]);

  const activeTrips = trips.filter((trip) => trip.status === "IN_PROGRESS");
  const scheduledTrips = trips.filter((trip) => trip.status === "SCHEDULED");
  const completedThisMonth = trips.filter(
    (trip) => trip.status === "COMPLETED" && trip.completedAt && trip.completedAt >= monthStart,
  );
  const overdueCount = maintenance.filter((item) => item.status === "OVERDUE").length;
  const availableVehicles = vehicles.filter((vehicle) => vehicle.status === "AVAILABLE").length;
  const availableDrivers = drivers.filter((driver) => driver.status === "AVAILABLE").length;
  const monthFuelCost = fuelLogs
    .filter((log) => log.logDate >= monthStart)
    .reduce((sum, log) => sum + log.totalCost, 0);

  const months = monthKeys();

  const tripsTrend = months.map((month) => {
    const inMonth = trips.filter((trip) => format(trip.scheduledStart, "yyyy-MM") === month.key);
    return {
      month: month.label,
      Completed: inMonth.filter((trip) => trip.status === "COMPLETED").length,
      "In progress": inMonth.filter((trip) => trip.status === "IN_PROGRESS").length,
      Scheduled: inMonth.filter((trip) => trip.status === "SCHEDULED").length,
      Cancelled: inMonth.filter((trip) => trip.status === "CANCELLED").length,
    };
  });

  const fuelTrend = months.map((month) => {
    const inMonth = fuelLogs.filter((log) => format(log.logDate, "yyyy-MM") === month.key);
    return {
      month: month.label,
      cost: Math.round(inMonth.reduce((sum, log) => sum + log.totalCost, 0)),
      liters: Math.round(inMonth.reduce((sum, log) => sum + log.liters, 0)),
    };
  });

  const fleetStatus = [
    {
      name: "Available",
      value: vehicles.filter((vehicle) => vehicle.status === "AVAILABLE").length,
      color: "#10b981",
    },
    {
      name: "On trip",
      value: vehicles.filter((vehicle) => vehicle.status === "ON_TRIP").length,
      color: "#0ea5e9",
    },
    {
      name: "Maintenance",
      value: vehicles.filter((vehicle) => vehicle.status === "MAINTENANCE").length,
      color: "#f59e0b",
    },
    {
      name: "Out of service",
      value: vehicles.filter((vehicle) => vehicle.status === "OUT_OF_SERVICE").length,
      color: "#f43f5e",
    },
  ];

  const recentActivity = await prisma.tripStatusHistory.findMany({
    include: {
      trip: { select: { tripNumber: true, id: true } },
      changedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 6,
  });

  const focusTrips = [...activeTrips, ...scheduledTrips].slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good ${greeting()}, ${user.name.split(" ")[0]}`}
        description={`${format(now, "EEEE, d MMMM yyyy")} · Here is what is moving across your fleet today.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/reports">
                <ArrowUpRight className="h-4 w-4" /> Reports
              </Link>
            </Button>
            <Button asChild>
              <Link href="/trips">
                <Route className="h-4 w-4" /> Dispatch a trip
              </Link>
            </Button>
          </>
        }
      />

      {overdueCount > 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-gradient-to-r from-rose-50 to-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="rounded-lg bg-rose-100 p-2 text-rose-600">
              <CircleAlert className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-rose-900">
                {overdueCount} maintenance {overdueCount === 1 ? "job is" : "jobs are"} overdue
              </p>
              <p className="text-xs text-rose-700/80">
                Schedule service to keep vehicles compliant and road-ready.
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" className="border-rose-200 text-rose-700" asChild>
            <Link href="/maintenance">Review maintenance</Link>
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Fleet available"
          value={`${availableVehicles}/${vehicles.length}`}
          hint={`${Math.round((availableVehicles / Math.max(vehicles.length, 1)) * 100)}% ready to dispatch`}
          icon={Truck}
          tone="amber"
        />
        <StatCard
          label="Active trips"
          value={`${activeTrips.length}`}
          hint={`${scheduledTrips.length} scheduled next`}
          icon={MapPinned}
          tone="sky"
        />
        <StatCard
          label="Available drivers"
          value={`${availableDrivers}/${drivers.length}`}
          hint="Roster updated from driver status"
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="Fuel spend this month"
          value={formatCurrency(monthFuelCost)}
          hint={`${completedThisMonth.length} deliveries completed this month`}
          icon={Fuel}
          tone="default"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Trip volume</CardTitle>
              <CardDescription>Dispatch activity over the last six months.</CardDescription>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              6 months
            </span>
          </CardHeader>
          <CardContent>
            <TripsTrendChart data={tripsTrend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fleet status</CardTitle>
            <CardDescription>Vehicle readiness right now.</CardDescription>
          </CardHeader>
          <CardContent>
            <FleetStatusChart data={fleetStatus} />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Fuel spend</CardTitle>
              <CardDescription>Monthly fuel cost across all vehicles.</CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild>
              <Link href="/fuel">
                View logs <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <FuelSpendChart data={fuelTrend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Maintenance radar</CardTitle>
              <CardDescription>Next service windows.</CardDescription>
            </div>
            <Button size="sm" variant="ghost" asChild>
              <Link href="/maintenance">
                All <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {maintenance.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
                No pending maintenance. The fleet is clear.
              </p>
            ) : (
              maintenance.slice(0, 4).map((item) => {
                const overdue = item.status === "OVERDUE" || item.scheduledDate < now;
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-3 rounded-lg border border-slate-100 px-3 py-2.5"
                  >
                    <span
                      className={`mt-0.5 rounded-md p-1.5 ${
                        overdue ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"
                      }`}
                    >
                      <Wrench className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-800">
                        {item.vehicle.plateNumber} · {item.description}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500">
                        <CalendarClock className="h-3 w-3" />
                        {overdue ? "Was due" : "Due"} {formatDate(item.scheduledDate)}
                      </p>
                    </div>
                    <Badge
                      variant={overdue ? "danger" : "warning"}
                      className="shrink-0 text-[9px]"
                    >
                      {overdue ? "Overdue" : "Scheduled"}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Trips in focus</CardTitle>
              <CardDescription>Active and upcoming dispatches.</CardDescription>
            </div>
            <Button size="sm" variant="outline" asChild>
              <Link href="/trips">Open dispatch board</Link>
            </Button>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {focusTrips.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-slate-500">No active or scheduled trips.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {focusTrips.map((trip) => {
                  const meta = tripStatusMeta(trip.status);
                  return (
                    <Link
                      key={trip.id}
                      href={`/trips/${trip.id}`}
                      className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-900 text-amber-400">
                          <Truck className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {trip.originName} <span className="text-slate-400">→</span>{" "}
                            {trip.destinationName}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {trip.tripNumber} · {trip.vehicle.plateNumber} ·{" "}
                            {trip.driver.user.name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 pl-12 sm:pl-0">
                        <span className="text-[11px] text-slate-500">
                          {formatDateTime(trip.scheduledStart)}
                        </span>
                        <Badge className={`border ${meta.className}`}>{meta.label}</Badge>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest trip milestone updates.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentActivity.length === 0 ? (
              <p className="text-sm text-slate-500">No activity yet.</p>
            ) : (
              recentActivity.map((activity) => (
                <div key={activity.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="mt-1 h-2 w-2 rounded-full bg-amber-500" />
                    <span className="mt-1 w-px flex-1 bg-slate-200" />
                  </div>
                  <div className="min-w-0 pb-1">
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">
                        {activity.changedBy?.name ?? "System"}
                      </span>{" "}
                      moved{" "}
                      <Link
                        href={`/trips/${activity.trip.id}`}
                        className="font-medium text-sky-700 hover:underline"
                      >
                        {activity.trip.tripNumber}
                      </Link>{" "}
                      to {tripStatusMeta(activity.status).label.toLowerCase()}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" /> {timeAgo(activity.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/trips", label: "Dispatch a new trip", icon: Route, copy: "Assign vehicle & driver" },
          { href: "/map", label: "Track the fleet", icon: MapPinned, copy: "Live positions on map" },
          { href: "/fuel", label: "Log fuel", icon: Fuel, copy: "Record a fill-up" },
          { href: "/reports", label: "Download reports", icon: ArrowUpRight, copy: "Excel trip & cost exports" },
        ].map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
          >
            <span className="rounded-lg bg-slate-900 p-2.5 text-amber-400 transition-colors group-hover:bg-amber-500 group-hover:text-slate-950">
              <action.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">{action.label}</p>
              <p className="truncate text-[10px] text-slate-500">{action.copy}</p>
            </div>
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-amber-500" />
          </Link>
        ))}
      </div>
    </div>
  );
}

async function DriverDashboard({ userId, name }: { userId: string; name: string }) {
  const driver = await prisma.driverProfile.findUnique({
    where: { userId },
    include: { user: { select: { name: true } } },
  });

  const now = new Date();

  if (!driver) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Welcome, ${name.split(" ")[0]}`}
          description="Your driver profile is not set up yet. Contact the fleet administrator."
        />
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
            <Truck className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-800">Driver profile required</p>
            <p className="max-w-sm text-xs text-slate-500">
              Once an administrator creates your driver profile, your assigned trips and
              fuel logs will appear here.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const rangeStart = startOfMonth(subMonths(now, MONTHS_BACK));

  const [trips, fuelLogs, notifications] = await Promise.all([
    prisma.trip.findMany({
      where: { driverId: driver.id },
      include: { vehicle: { select: { plateNumber: true, make: true, model: true } } },
      orderBy: { scheduledStart: "desc" },
    }),
    prisma.fuelLog.findMany({
      where: { createdById: userId, logDate: { gte: rangeStart } },
      select: { logDate: true, totalCost: true, liters: true },
    }),
    prisma.notification.findMany({
      where: { userId, isRead: false },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);

  const activeTrip = trips.find((trip) => trip.status === "IN_PROGRESS");
  const nextTrip = trips.find((trip) => trip.status === "SCHEDULED");
  const completed = trips.filter((trip) => trip.status === "COMPLETED");
  const monthCompleted = completed.filter(
    (trip) => trip.completedAt && trip.completedAt >= startOfMonth(now),
  );
  const monthDistance = completed
    .filter((trip) => trip.completedAt && trip.completedAt >= startOfMonth(now))
    .reduce((sum, trip) => sum + (trip.distanceKm ?? 0), 0);
  const lifetimeDistance = completed.reduce((sum, trip) => sum + (trip.distanceKm ?? 0), 0);
  const monthFuelCost = fuelLogs
    .filter((log) => log.logDate >= startOfMonth(now))
    .reduce((sum, log) => sum + log.totalCost, 0);

  const months = monthKeys();
  const distanceTrend = months.map((month) => {
    const inMonth = completed.filter(
      (trip) => trip.completedAt && format(trip.completedAt, "yyyy-MM") === month.key,
    );
    return {
      month: month.label,
      distance: inMonth.reduce((sum, trip) => sum + (trip.distanceKm ?? 0), 0),
      trips: inMonth.length,
    };
  });

  const fuelTrend = months.map((month) => {
    const inMonth = fuelLogs.filter((log) => format(log.logDate, "yyyy-MM") === month.key);
    return {
      month: month.label,
      cost: Math.round(inMonth.reduce((sum, log) => sum + log.totalCost, 0)),
      liters: Math.round(inMonth.reduce((sum, log) => sum + log.liters, 0)),
    };
  });

  const focusTrip = activeTrip ?? nextTrip;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good ${greeting()}, ${driver.user.name.split(" ")[0]}`}
        description={`${format(now, "EEEE, d MMMM yyyy")} · Your driving desk — trips, distance and fuel.`}
        actions={
          <Button asChild>
            <Link href="/trips">
              <Route className="h-4 w-4" /> My trips
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned trips"
          value={`${trips.length}`}
          hint={`${completed.length} completed overall`}
          icon={Route}
          tone="amber"
        />
        <StatCard
          label="Distance this month"
          value={`${formatNumber(monthDistance)} km`}
          hint={`${formatNumber(lifetimeDistance)} km lifetime`}
          icon={MapPinned}
          tone="sky"
        />
        <StatCard
          label="Deliveries this month"
          value={`${monthCompleted.length}`}
          hint="Completed with proof of delivery"
          icon={Truck}
          tone="emerald"
        />
        <StatCard
          label="Fuel logged this month"
          value={formatCurrency(monthFuelCost)}
          hint={`${formatNumber(fuelLogs.reduce((sum, log) => sum + log.liters, 0))} litres recorded`}
          icon={Fuel}
          tone="default"
        />
      </div>

      {focusTrip ? (
        <Card className="overflow-hidden border-slate-900 bg-slate-950 text-white">
          <div className="grid gap-6 p-6 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  {focusTrip.status === "IN_PROGRESS" ? "Current trip" : "Next assignment"}
                </span>
                <span className="text-[11px] text-slate-400">{focusTrip.tripNumber}</span>
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight">
                {focusTrip.originName}{" "}
                <span className="text-slate-500">→</span> {focusTrip.destinationName}
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                {focusTrip.vehicle.make} {focusTrip.vehicle.model} · {focusTrip.vehicle.plateNumber}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Scheduled</p>
                  <p className="mt-1 font-medium text-slate-200">
                    {formatDateTime(focusTrip.scheduledStart)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Distance</p>
                  <p className="mt-1 font-medium text-slate-200">
                    {formatNumber(focusTrip.distanceKm ?? 0)} km
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Cargo</p>
                  <p className="mt-1 font-medium text-slate-200">
                    {focusTrip.cargoDescription ?? "General"}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-col justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Quick actions
              </p>
              <Button className="w-full justify-between bg-amber-500 text-slate-950 hover:bg-amber-400" asChild>
                <Link href={`/trips/${focusTrip.id}`}>
                  Open trip workspace <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                variant="outline"
                className="w-full justify-between border-white/15 bg-transparent text-slate-200 hover:bg-white/10 hover:text-white"
                asChild
              >
                <Link href="/map">
                  View live map <MapPinned className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Distance driven</CardTitle>
            <CardDescription>Completed distance per month.</CardDescription>
          </CardHeader>
          <CardContent>
            <DriverDistanceChart data={distanceTrend} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Fuel spend</CardTitle>
            <CardDescription>Fill-ups you recorded.</CardDescription>
          </CardHeader>
          <CardContent>
            <FuelSpendChart data={fuelTrend} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>My trips</CardTitle>
              <CardDescription>Every assignment on your record.</CardDescription>
            </div>
            <Button size="sm" variant="outline" asChild>
              <Link href="/trips">Open all</Link>
            </Button>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {trips.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-slate-500">No trips assigned yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {trips.slice(0, 6).map((trip) => {
                  const meta = tripStatusMeta(trip.status);
                  return (
                    <Link
                      key={trip.id}
                      href={`/trips/${trip.id}`}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                        <Truck className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {trip.originName} → {trip.destinationName}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {trip.tripNumber} · {formatDate(trip.scheduledStart)}
                        </p>
                      </div>
                      <Badge className={`border ${meta.className}`}>{meta.label}</Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your alerts</CardTitle>
            <CardDescription>Unread notifications from dispatch.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notifications.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
                You are all caught up.
              </p>
            ) : (
              notifications.map((notification) => (
                <Link
                  key={notification.id}
                  href={notification.link ?? "/notifications"}
                  className="block rounded-lg border border-slate-100 px-3 py-2.5 transition-colors hover:border-amber-200 hover:bg-amber-50/50"
                >
                  <p className="text-xs font-semibold text-slate-800">{notification.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                    {notification.message}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {timeAgo(notification.createdAt)}
                  </p>
                </Link>
              ))
            )}
            <Button variant="outline" size="sm" className="w-full" asChild>
              <Link href="/notifications">Open notifications</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}
