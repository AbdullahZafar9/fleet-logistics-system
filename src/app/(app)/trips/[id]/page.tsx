import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Fuel,
  MapPin,
  Package,
  Phone,
  Truck,
  UserRound,
  Wrench,
} from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  VEHICLE_TYPE_LABELS,
} from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { MapPanel } from "@/components/maps/map-panel";
import type { MapTrip } from "@/components/maps/types";
import { TripActions } from "./trip-actions";

export const metadata = { title: "Trip details" };

export default async function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) notFound();

  const trip = await prisma.trip.findUnique({
    where: { id },
    include: {
      vehicle: true,
      driver: { include: { user: { select: { id: true, name: true, email: true, phone: true } } } },
      createdBy: { select: { name: true } },
      deliveryProof: true,
      locations: { orderBy: { recordedAt: "desc" }, take: 20 },
      fuelLogs: { orderBy: { logDate: "desc" } },
      statusHistory: {
        orderBy: { createdAt: "asc" },
        include: { changedBy: { select: { name: true } } },
      },
    },
  });

  if (!trip) notFound();
  if (user.role === "DRIVER" && trip.driver.userId !== user.id) notFound();

  const mapTrip: MapTrip = {
    id: trip.id,
    tripNumber: trip.tripNumber,
    status: trip.status,
    driverName: trip.driver.user.name,
    vehiclePlate: trip.vehicle.plateNumber,
    origin: { name: trip.originName, lat: trip.originLat, lng: trip.originLng },
    destination: {
      name: trip.destinationName,
      lat: trip.destinationLat,
      lng: trip.destinationLng,
    },
    current: {
      lat: trip.currentLat ?? trip.originLat,
      lng: trip.currentLng ?? trip.originLng,
    },
    speedKph: trip.locations[0]?.speedKph ?? undefined,
  };

  const fuelCost = trip.fuelLogs.reduce((sum, log) => sum + log.totalCost, 0);
  const latestPing = trip.locations[0];

  return (
    <div className="space-y-5">
      <Link
        href="/trips"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to trips
      </Link>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-900 px-2 py-1 font-mono text-[10px] font-semibold tracking-wide text-amber-400">
              {trip.tripNumber}
            </span>
            <StatusBadge kind="trip" value={trip.status} />
            {trip.status === "IN_PROGRESS" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Live
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {trip.originName}
            <ArrowRight className="h-5 w-5 text-amber-500" />
            {trip.destinationName}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Scheduled {formatDateTime(trip.scheduledStart)} · Created by {trip.createdBy.name}
          </p>
        </div>

        <TripActions
          tripId={trip.id}
          status={trip.status}
          role={user.role}
          currentLat={mapTrip.current.lat}
          currentLng={mapTrip.current.lng}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Route & live position</CardTitle>
                <CardDescription>
                  {latestPing
                    ? `Last GPS ping ${formatDateTime(latestPing.recordedAt)}`
                    : "Awaiting first GPS ping from the driver"}
                </CardDescription>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-500">
                <MapPin className="h-3 w-3" /> OpenStreetMap
              </span>
            </CardHeader>
            <div className="h-80 border-y border-slate-100 sm:h-96">
              <MapPanel trips={[mapTrip]} />
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                  Pickup
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{trip.originName}</p>
                <p className="text-[11px] text-slate-500">{trip.originAddress ?? "—"}</p>
              </div>
              <div className="rounded-lg border border-rose-100 bg-rose-50/60 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                  Drop-off
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{trip.destinationName}</p>
                <p className="text-[11px] text-slate-500">{trip.destinationAddress ?? "—"}</p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Trip progress</CardTitle>
              <CardDescription>Every milestone recorded by dispatch and the driver.</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-5 border-l border-slate-200 pl-5">
                {trip.statusHistory.map((entry) => (
                  <li key={entry.id} className="relative">
                    <span className="absolute -left-[26px] top-0.5 grid h-3 w-3 place-items-center rounded-full border-2 border-white bg-amber-500 ring-1 ring-amber-200" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge kind="trip" value={entry.status} />
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{entry.note ?? "Status updated."}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      by {entry.changedBy?.name ?? "System"}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Fuel on this trip</CardTitle>
                <CardDescription>
                  {trip.fuelLogs.length} fill-up{trip.fuelLogs.length === 1 ? "" : "s"} ·{" "}
                  {formatCurrency(fuelCost)} total
                </CardDescription>
              </div>
              <Fuel className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {trip.fuelLogs.length === 0 ? (
                <p className="px-5 pb-6 text-xs text-slate-500">No fuel logged for this trip yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {trip.fuelLogs.map((log) => (
                    <div key={log.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          {formatNumber(log.liters)} L · {log.stationName ?? "Station"}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {formatDate(log.logDate)} · {formatNumber(log.odometerKm)} km
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-slate-900">
                          {formatCurrency(log.totalCost)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {formatCurrency(log.pricePerLiter)}/L
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dispatch summary</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div>
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <Package className="h-3 w-3" /> Distance
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {formatNumber(trip.distanceKm ?? 0)} km
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <Package className="h-3 w-3" /> Cargo
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {trip.cargoWeightKg ? `${formatNumber(trip.cargoWeightKg)} kg` : "—"}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <CalendarClock className="h-3 w-3" /> Started
                </p>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  {trip.startedAt ? formatDateTime(trip.startedAt) : "Not started"}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <CheckCircle2 className="h-3 w-3" /> Completed
                </p>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  {trip.completedAt ? formatDateTime(trip.completedAt) : "Pending"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Cargo description
                </p>
                <p className="mt-1 text-xs text-slate-700">{trip.cargoDescription ?? "—"}</p>
              </div>
              {trip.notes ? (
                <div className="col-span-2 rounded-lg bg-amber-50 px-3 py-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                    Dispatch note
                  </p>
                  <p className="mt-1 text-xs text-amber-900">{trip.notes}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Vehicle</CardTitle>
              <Truck className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{trip.vehicle.plateNumber}</p>
                  <p className="text-[11px] text-slate-500">
                    {trip.vehicle.make} {trip.vehicle.model} · {trip.vehicle.year}
                  </p>
                </div>
                <StatusBadge kind="vehicle" value={trip.vehicle.status} />
              </div>
              <dl className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px]">
                <div>
                  <dt className="text-slate-400">Type</dt>
                  <dd className="font-medium text-slate-700">
                    {VEHICLE_TYPE_LABELS[trip.vehicle.type] ?? trip.vehicle.type}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Capacity</dt>
                  <dd className="font-medium text-slate-700">
                    {formatNumber(trip.vehicle.capacityKg)} kg
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Odometer</dt>
                  <dd className="font-medium text-slate-700">
                    {formatNumber(trip.vehicle.odometerKm)} km
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Last service</dt>
                  <dd className="font-medium text-slate-700">
                    {formatDate(trip.vehicle.lastServiceAt)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Driver</CardTitle>
              <UserRound className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-2.5">
              <div>
                <p className="text-sm font-semibold text-slate-900">{trip.driver.user.name}</p>
                <p className="text-[11px] text-slate-500">{trip.driver.user.email}</p>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <Phone className="h-3 w-3 text-slate-400" /> {trip.driver.phone}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <Wrench className="h-3 w-3 text-slate-400" /> Licence {trip.driver.licenseNumber}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <Clock className="h-3 w-3 text-slate-400" /> Licence expires{" "}
                {formatDate(trip.driver.licenseExpiry)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Proof of delivery</CardTitle>
              <CardDescription>
                {trip.deliveryProof
                  ? "Signed off at the destination."
                  : "Captured when the trip is completed."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {trip.deliveryProof ? (
                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span className="font-medium">
                      Delivered to {trip.deliveryProof.recipientName}
                    </span>
                  </div>
                  <p className="text-slate-500">
                    {formatDateTime(trip.deliveryProof.deliveredAt)}
                    {trip.deliveryProof.recipientPhone
                      ? ` · ${trip.deliveryProof.recipientPhone}`
                      : ""}
                  </p>
                  {trip.deliveryProof.notes ? (
                    <p className="text-slate-600">{trip.deliveryProof.notes}</p>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center">
                  <CheckCircle2 className="mx-auto h-5 w-5 text-slate-300" />
                  <p className="mt-2 text-[11px] font-medium text-slate-600">Awaiting delivery</p>
                  <p className="text-[10px] text-slate-400">
                    The driver confirms recipient details on completion.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {user.role !== "DRIVER" ? (
            <Button variant="outline" className="w-full" asChild>
              <Link href="/map">
                <MapPin className="h-4 w-4" /> Track on live map
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
