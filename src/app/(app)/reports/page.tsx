import {
  Download,
  FileSpreadsheet,
  Fuel,
  Gauge,
  Route,
  TrendingUp,
  Wrench,
} from "lucide-react";
import { format, subMonths } from "date-fns";

import { prisma } from "@/lib/db";
import { formatCurrency, formatNumber, timeAgo } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, StatCard } from "@/components/shared/page-header";
import {
  DeliveryMixChart,
  FuelByVehicleChart,
  MaintenanceTrendChart,
} from "./reports-charts";

export const metadata = { title: "Reports" };

const EXPORTS = [
  { type: "trips", label: "Trip register", description: "Every dispatch with route, driver and status." },
  { type: "fuel", label: "Fuel ledger", description: "Fill-ups, litres, prices and odometers." },
  { type: "maintenance", label: "Maintenance costs", description: "Jobs, vendors, costs and completion dates." },
];

export default async function ReportsPage() {
  const [trips, fuelLogs, maintenance, vehicles] = await Promise.all([
    prisma.trip.findMany({
      include: {
        vehicle: { select: { plateNumber: true } },
        driver: { select: { user: { select: { name: true } } } },
      },
      orderBy: { scheduledStart: "desc" },
    }),
    prisma.fuelLog.findMany({
      include: { vehicle: { select: { plateNumber: true } } },
      orderBy: { logDate: "desc" },
    }),
    prisma.maintenance.findMany({
      include: { vehicle: { select: { plateNumber: true } } },
      orderBy: { scheduledDate: "desc" },
    }),
    prisma.vehicle.findMany({ select: { id: true, plateNumber: true } }),
  ]);

  const completed = trips.filter((trip) => trip.status === "COMPLETED");
  const cancelled = trips.filter((trip) => trip.status === "CANCELLED");
  const inProgress = trips.filter((trip) => trip.status === "IN_PROGRESS");
  const scheduled = trips.filter((trip) => trip.status === "SCHEDULED");

  const totalDistance = completed.reduce((sum, trip) => sum + (trip.distanceKm ?? 0), 0);
  const totalLitres = fuelLogs.reduce((sum, log) => sum + log.liters, 0);
  const totalFuelCost = fuelLogs.reduce((sum, log) => sum + log.totalCost, 0);
  const totalMaintenanceCost = maintenance
    .filter((record) => record.status === "COMPLETED")
    .reduce((sum, record) => sum + (record.cost ?? 0), 0);
  const efficiency = totalLitres ? totalDistance / totalLitres : 0;
  const completionRate = trips.length ? (completed.length / trips.length) * 100 : 0;

  const vehicleStats = new Map<
    string,
    { plate: string; fuel: number; litres: number; maintenance: number; distance: number; trips: number }
  >();

  vehicles.forEach((vehicle) => {
    vehicleStats.set(vehicle.plateNumber, {
      plate: vehicle.plateNumber,
      fuel: 0,
      litres: 0,
      maintenance: 0,
      distance: 0,
      trips: 0,
    });
  });

  fuelLogs.forEach((log) => {
    const entry = vehicleStats.get(log.vehicle.plateNumber);
    if (!entry) return;
    entry.fuel += log.totalCost;
    entry.litres += log.liters;
  });

  maintenance.forEach((record) => {
    const entry = vehicleStats.get(record.vehicle.plateNumber);
    if (!entry || record.status !== "COMPLETED") return;
    entry.maintenance += record.cost ?? 0;
  });

  completed.forEach((trip) => {
    const entry = vehicleStats.get(trip.vehicle.plateNumber);
    if (!entry) return;
    entry.distance += trip.distanceKm ?? 0;
    entry.trips += 1;
  });

  const vehicleRows = Array.from(vehicleStats.values()).sort(
    (a, b) => b.fuel + b.maintenance - (a.fuel + a.maintenance),
  );

  const fuelByVehicle = [...vehicleRows]
    .sort((a, b) => b.fuel - a.fuel)
    .slice(0, 6)
    .map((row) => ({ vehicle: row.plate, fuel: Math.round(row.fuel) }));

  const now = new Date();
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = subMonths(now, 5 - index);
    return { key: format(date, "yyyy-MM"), label: format(date, "MMM") };
  });

  const maintenanceTrend = months.map((month) => ({
    month: month.label,
    cost: maintenance
      .filter(
        (record) =>
          record.status === "COMPLETED" &&
          record.completedDate &&
          format(record.completedDate, "yyyy-MM") === month.key,
      )
      .reduce((sum, record) => sum + (record.cost ?? 0), 0),
  }));

  const deliveryMix = [
    { name: "Completed", value: completed.length, color: "#10b981" },
    { name: "In progress", value: inProgress.length, color: "#f59e0b" },
    { name: "Scheduled", value: scheduled.length, color: "#0ea5e9" },
    { name: "Cancelled", value: cancelled.length, color: "#f43f5e" },
  ];

  const driverRows = new Map<
    string,
    { name: string; assigned: number; completed: number; distance: number }
  >();

  trips.forEach((trip) => {
    const name = trip.driver.user.name;
    const entry = driverRows.get(name) ?? { name, assigned: 0, completed: 0, distance: 0 };
    entry.assigned += 1;
    if (trip.status === "COMPLETED") {
      entry.completed += 1;
      entry.distance += trip.distanceKm ?? 0;
    }
    driverRows.set(name, entry);
  });

  const drivers = Array.from(driverRows.values()).sort((a, b) => b.completed - a.completed);
  const latestFuel = fuelLogs[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & exports"
        description="Operational performance, cost efficiency and audit-ready downloads."
        actions={
          <Button variant="outline" asChild>
            <a href="/api/reports/export?type=trips" download>
              <Download className="h-4 w-4" /> Export trips (.xlsx)
            </a>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Completion rate"
          value={`${completionRate.toFixed(0)}%`}
          hint={`${completed.length} of ${trips.length} trips delivered`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Distance completed"
          value={`${formatNumber(totalDistance)} km`}
          hint={`${scheduled.length} trips still scheduled`}
          icon={Route}
          tone="sky"
        />
        <StatCard
          label="Fuel efficiency"
          value={`${efficiency.toFixed(1)} km/L`}
          hint={`${formatNumber(totalLitres)} litres consumed`}
          icon={Gauge}
          tone="amber"
        />
        <StatCard
          label="Operating cost"
          value={formatCurrency(totalFuelCost + totalMaintenanceCost)}
          hint={`${formatCurrency(totalFuelCost)} fuel · ${formatCurrency(totalMaintenanceCost)} maintenance`}
          icon={Wrench}
          tone="default"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Fuel cost by vehicle</CardTitle>
            <CardDescription>Top spend across the current fleet.</CardDescription>
          </CardHeader>
          <CardContent>
            <FuelByVehicleChart data={fuelByVehicle} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Maintenance spend trend</CardTitle>
            <CardDescription>Completed jobs per month, last six months.</CardDescription>
          </CardHeader>
          <CardContent>
            <MaintenanceTrendChart data={maintenanceTrend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Delivery mix</CardTitle>
            <CardDescription>All dispatches by current status.</CardDescription>
          </CardHeader>
          <CardContent>
            <DeliveryMixChart data={deliveryMix} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Download reports</CardTitle>
            <CardDescription>Formatted Excel workbooks for submission and audit.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {EXPORTS.map((report) => (
              <a
                key={report.type}
                href={`/api/reports/export?type=${report.type}`}
                download
                className="group flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-3 transition-colors hover:border-amber-300 hover:bg-amber-50/50"
              >
                <span className="rounded-lg bg-slate-100 p-2 text-slate-500 transition-colors group-hover:bg-amber-500 group-hover:text-slate-950">
                  <FileSpreadsheet className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900">{report.label}</p>
                  <p className="text-[10px] text-slate-500">{report.description}</p>
                </div>
                <Download className="h-4 w-4 text-slate-300 group-hover:text-amber-600" />
              </a>
            ))}
            <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-[10px] text-slate-500">
              <span className="font-semibold text-slate-700">Latest fuel entry:</span>{" "}
              {latestFuel
                ? `${latestFuel.vehicle.plateNumber} · ${formatNumber(latestFuel.liters)} L · ${timeAgo(latestFuel.logDate)}`
                : "No fuel logged yet."}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Driver performance</CardTitle>
            <CardDescription>Completed volume and distance per driver.</CardDescription>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/70 text-left text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-2.5 font-semibold">Driver</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Assigned</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Completed</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Distance</th>
                  </tr>
                </thead>
                <tbody>
                  {drivers.map((driver) => (
                    <tr key={driver.name} className="border-b border-slate-100 last:border-0">
                      <td className="px-5 py-3 text-xs font-medium text-slate-800">{driver.name}</td>
                      <td className="px-5 py-3 text-right text-xs text-slate-600">{driver.assigned}</td>
                      <td className="px-5 py-3 text-right text-xs font-semibold text-emerald-700">
                        {driver.completed}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-600">
                        {formatNumber(driver.distance)} km
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vehicle cost performance</CardTitle>
            <CardDescription>Fuel, maintenance and efficiency by plate.</CardDescription>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/70 text-left text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-2.5 font-semibold">Vehicle</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Fuel</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Service</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Efficiency</th>
                  </tr>
                </thead>
                <tbody>
                  {vehicleRows.map((row) => (
                    <tr key={row.plate} className="border-b border-slate-100 last:border-0">
                      <td className="px-5 py-3 text-xs font-medium text-slate-800">{row.plate}</td>
                      <td className="px-5 py-3 text-right text-xs text-slate-600">
                        {formatCurrency(row.fuel)}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-600">
                        {formatCurrency(row.maintenance)}
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-semibold text-slate-800">
                        {row.litres ? `${(row.distance / row.litres).toFixed(1)} km/L` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <p className="flex items-center gap-1.5 text-[10px] text-slate-400">
        <Fuel className="h-3 w-3" /> Exports reflect live data at download time. Fuel efficiency is
        calculated from completed trip distance divided by litres logged.
      </p>
    </div>
  );
}
