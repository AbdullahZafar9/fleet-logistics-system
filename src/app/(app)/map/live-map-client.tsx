"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Gauge, MapPin, RefreshCw, Truck, Wifi } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MapPanel } from "@/components/maps/map-panel";
import type { MapTrip } from "@/components/maps/types";
import { formatNumber, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SessionRole } from "@/lib/jwt";

type LiveTrip = {
  id: string;
  tripNumber: string;
  status: string;
  vehiclePlate: string;
  vehicleName: string;
  driverName: string;
  origin: { name: string; lat: number; lng: number };
  destination: { name: string; lat: number; lng: number };
  current: { lat: number; lng: number };
  speedKph: number;
  lastPingAt: string | null;
  distanceKm: number | null;
};

export function LiveMapClient({
  initialTrips,
  role,
}: {
  initialTrips: LiveTrip[];
  role: SessionRole;
}) {
  const [trips, setTrips] = useState(initialTrips);
  const [selectedId, setSelectedId] = useState<string | null>(initialTrips[0]?.id ?? null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const response = await fetch("/api/trips/live", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to refresh");
      const payload = (await response.json()) as {
        data: {
          items: Array<{
            id: string;
            tripNumber: string;
            status: string;
            vehicle: { plateNumber: string; make: string; model: string };
            driverName: string;
            origin: { name: string; lat: number; lng: number };
            destination: { name: string; lat: number; lng: number };
            current: { lat: number; lng: number };
            speedKph: number;
            lastPingAt: string | null;
            distanceKm: number | null;
          }>;
        };
      };

      setTrips(
        payload.data.items.map((trip) => ({
          id: trip.id,
          tripNumber: trip.tripNumber,
          status: trip.status,
          vehiclePlate: trip.vehicle.plateNumber,
          vehicleName: `${trip.vehicle.make} ${trip.vehicle.model}`,
          driverName: trip.driverName,
          origin: trip.origin,
          destination: trip.destination,
          current: trip.current,
          speedKph: trip.speedKph,
          lastPingAt: trip.lastPingAt,
          distanceKm: trip.distanceKm,
        })),
      );
      setLastUpdated(new Date());
    } catch {
      if (!silent) toast.error("Unable to refresh live positions.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const kickoff = setTimeout(() => void refresh(true), 0);
    timer.current = setInterval(() => void refresh(true), 30_000);
    return () => {
      clearTimeout(kickoff);
      if (timer.current) clearInterval(timer.current);
    };
  }, [refresh]);

  const selected = trips.find((trip) => trip.id === selectedId) ?? trips[0];
  const mapTrips: MapTrip[] = (selected ? [selected] : trips).map((trip) => ({
    id: trip.id,
    tripNumber: trip.tripNumber,
    status: trip.status,
    driverName: trip.driverName,
    vehiclePlate: trip.vehiclePlate,
    origin: trip.origin,
    destination: trip.destination,
    current: trip.current,
    speedKph: trip.speedKph,
  }));

  const averageSpeed = trips.length
    ? Math.round(trips.reduce((sum, trip) => sum + trip.speedKph, 0) / trips.length)
    : 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="rounded-lg bg-sky-50 p-2.5 text-sky-600">
            <Truck className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Vehicles on road
            </p>
            <p className="text-xl font-semibold text-slate-950">{trips.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
            <Gauge className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Average reported speed
            </p>
            <p className="text-xl font-semibold text-slate-950">{averageSpeed} km/h</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600">
            <Wifi className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Telemetry
            </p>
            <p className="text-xs font-semibold text-slate-900">Auto-refresh · 30s</p>
            <p className="text-[10px] text-slate-400">
              {lastUpdated ? `Updated ${timeAgo(lastUpdated)}` : "Connecting…"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <Card className="flex max-h-[640px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">Active trips</p>
              <p className="text-[10px] text-slate-400">
                {role === "DRIVER" ? "Your live assignments" : "Fleet-wide live assignments"}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refresh()}
              disabled={refreshing}
              aria-label="Refresh positions"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {trips.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
                <MapPin className="h-6 w-6 text-slate-300" />
                <p className="text-xs font-medium text-slate-600">No vehicles currently moving</p>
                <p className="text-[11px] text-slate-400">
                  Start a scheduled trip to see it appear here.
                </p>
                <Button size="sm" variant="outline" asChild>
                  <Link href="/trips">Open dispatch board</Link>
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {trips.map((trip) => (
                  <li key={trip.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(trip.id)}
                      className={cn(
                        "w-full px-4 py-3.5 text-left transition-colors hover:bg-slate-50",
                        selected?.id === trip.id && "bg-amber-50/70",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-400">
                            {trip.vehiclePlate}
                          </span>
                          <span className="text-[10px] text-slate-400">{trip.tripNumber}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                          {Math.round(trip.speedKph)} km/h
                        </span>
                      </div>
                      <p className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-slate-800">
                        {trip.origin.name}
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                        {trip.destination.name}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                        <span>{trip.driverName}</span>
                        <span>{trip.lastPingAt ? timeAgo(trip.lastPingAt) : "No ping yet"}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                {selected
                  ? `${selected.vehiclePlate} · ${selected.origin.name} → ${selected.destination.name}`
                  : "Fleet overview"}
              </p>
              <p className="text-[10px] text-slate-400">
                {selected
                  ? `${selected.driverName} · ${formatNumber(selected.distanceKm ?? 0)} km route`
                  : "All active vehicles"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Pickup
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Drop-off
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> Vehicle
              </span>
              {selected ? (
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/trips/${selected.id}`}>
                    Open trip <ArrowRight className="h-3 w-3" />
                  </Link>
                </Button>
              ) : null}
            </div>
          </div>
          <div className="h-[430px] sm:h-[520px]">
            <MapPanel trips={mapTrips} />
          </div>
        </Card>
      </div>
    </div>
  );
}
