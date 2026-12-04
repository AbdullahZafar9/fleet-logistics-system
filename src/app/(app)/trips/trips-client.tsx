"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  MapPin,
  Plus,
  Route,
  Search,
  Truck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/shared/form-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTime, formatNumber, VEHICLE_TYPE_LABELS } from "@/lib/format";
import { TRIP_STATUSES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { SessionRole } from "@/lib/jwt";

type City = { name: string; address: string; lat: number; lng: number };

type Trip = {
  id: string;
  tripNumber: string;
  originName: string;
  destinationName: string;
  status: string;
  scheduledStart: Date | string;
  startedAt: Date | string | null;
  completedAt: Date | string | null;
  distanceKm: number | null;
  cargoDescription: string | null;
  cargoWeightKg: number | null;
  vehicle: { plateNumber: string; make: string; model: string };
  driver: { id: string; user: { name: string } };
};

type VehicleOption = {
  id: string;
  plateNumber: string;
  make: string;
  model: string;
  capacityKg: number;
  type: string;
};

type DriverOption = { id: string; licenseNumber: string; user: { name: string } };

type TripForm = {
  vehicleId: string;
  driverId: string;
  originName: string;
  destinationName: string;
  scheduledStart: string;
  distanceKm: string;
  cargoDescription: string;
  cargoWeightKg: string;
  notes: string;
};

function defaultStart() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function haversine(a: City, b: City) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 1.25);
}

export function TripsClient({
  trips,
  vehicles,
  drivers,
  cities,
  role,
}: {
  trips: Trip[];
  vehicles: VehicleOption[];
  drivers: DriverOption[];
  cities: readonly City[];
  role: SessionRole;
}) {
  const router = useRouter();
  const canDispatch = role !== "DRIVER";
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<TripForm>({
    vehicleId: "",
    driverId: "",
    originName: "",
    destinationName: "",
    scheduledStart: defaultStart(),
    distanceKm: "",
    cargoDescription: "",
    cargoWeightKg: "",
    notes: "",
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return trips.filter((trip) => {
      const matchesSearch =
        !term ||
        `${trip.tripNumber} ${trip.originName} ${trip.destinationName} ${trip.vehicle.plateNumber} ${trip.driver.user.name}`
          .toLowerCase()
          .includes(term);
      const matchesStatus = status === "ALL" || trip.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [trips, search, status]);

  function openCreate() {
    setForm({
      vehicleId: "",
      driverId: "",
      originName: "",
      destinationName: "",
      scheduledStart: defaultStart(),
      distanceKm: "",
      cargoDescription: "",
      cargoWeightKg: "",
      notes: "",
    });
    setError(null);
    setOpen(true);
  }

  function set<K extends keyof TripForm>(key: K, value: TripForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function chooseCity(which: "origin" | "destination", name: string) {
    const origin = cities.find((city) => city.name === name);
    const destination = cities.find((city) => city.name === form.destinationName);

    setForm((current) => {
      const next = {
        ...current,
        [which === "origin" ? "originName" : "destinationName"]: name,
      };
      const from = which === "origin" ? origin : cities.find((city) => city.name === current.originName);
      const to = which === "destination" ? destination : cities.find((city) => city.name === next.destinationName);
      if (from && to && from.name !== to.name) {
        next.distanceKm = String(haversine(from, to));
      }
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const origin = cities.find((city) => city.name === form.originName);
    const destination = cities.find((city) => city.name === form.destinationName);

    if (!origin || !destination) {
      setError("Choose both an origin and destination city.");
      setSaving(false);
      return;
    }

    if (origin.name === destination.name) {
      setError("Origin and destination must be different cities.");
      setSaving(false);
      return;
    }

    if (!form.vehicleId || !form.driverId) {
      setError("Select an available vehicle and driver.");
      setSaving(false);
      return;
    }

    const payload = {
      vehicleId: form.vehicleId,
      driverId: form.driverId,
      originName: origin.name,
      originAddress: origin.address,
      originLat: origin.lat,
      originLng: origin.lng,
      destinationName: destination.name,
      destinationAddress: destination.address,
      destinationLat: destination.lat,
      destinationLng: destination.lng,
      scheduledStart: form.scheduledStart,
      distanceKm: form.distanceKm ? Number(form.distanceKm) : null,
      cargoDescription: form.cargoDescription || null,
      cargoWeightKg: form.cargoWeightKg ? Number(form.cargoWeightKg) : null,
      notes: form.notes || null,
    };

    try {
      const response = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string; data?: { id: string } };

      if (!response.ok) {
        setError(result.error ?? "Unable to dispatch this trip.");
        return;
      }

      toast.success("Trip dispatched.", {
        description: `${origin.name} → ${destination.name} · notification sent to the driver.`,
      });
      setOpen(false);
      router.push(`/trips/${result.data?.id ?? ""}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search trip, route, vehicle or driver…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-40">
            <option value="ALL">All statuses</option>
            {TRIP_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
          {canDispatch ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Dispatch trip
            </Button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Route}
            title="No trips found"
            description={
              trips.length === 0
                ? canDispatch
                  ? "Dispatch your first trip to get vehicles moving."
                  : "You have no trips assigned yet. Dispatch will notify you."
                : "Try changing the search or status filter."
            }
            action={
              canDispatch ? (
                <Button onClick={openCreate} variant="outline">
                  <Plus className="h-4 w-4" /> Dispatch trip
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-left text-[10px] uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Schedule</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Vehicle</th>
                <th className="hidden px-4 py-3 font-semibold lg:table-cell">Driver</th>
                <th className="hidden px-4 py-3 font-semibold xl:table-cell">Cargo</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((trip) => (
                <tr key={trip.id} className="border-b border-slate-100 transition-colors hover:bg-slate-50/60">
                  <td className="px-4 py-3.5">
                    <Link href={`/trips/${trip.id}`} className="group block">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 group-hover:text-amber-700">
                        {trip.originName}
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        {trip.destinationName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {trip.tripNumber} · {formatNumber(trip.distanceKm ?? 0)} km
                      </p>
                    </Link>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <CalendarClock className="h-3 w-3 text-slate-400" />
                      {formatDateTime(trip.scheduledStart)}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3.5 md:table-cell">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <Truck className="h-3 w-3 text-slate-400" />
                      {trip.vehicle.plateNumber}
                    </span>
                    <p className="pl-4 text-[10px] text-slate-400">
                      {trip.vehicle.make} {trip.vehicle.model}
                    </p>
                  </td>
                  <td className="hidden px-4 py-3.5 lg:table-cell">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <UserRound className="h-3 w-3 text-slate-400" />
                      {trip.driver.user.name}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3.5 text-xs text-slate-600 xl:table-cell">
                    {trip.cargoDescription ?? "—"}
                    {trip.cargoWeightKg ? (
                      <span className="block text-[10px] text-slate-400">
                        {formatNumber(trip.cargoWeightKg)} kg
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge kind="trip" value={trip.status} />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/trips/${trip.id}`}>
                        Open <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
        <span>
          Showing {filtered.length} of {trips.length} trips
        </span>
        <span className={cn("inline-flex items-center gap-1", role === "DRIVER" && "text-sky-600")}>
          <MapPin className="h-3 w-3" /> Live map updates from driver pings
        </span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Dispatch a trip</DialogTitle>
            <DialogDescription>
              Only available vehicles and drivers can be assigned. A 12-hour dispatch window is
              enforced to prevent double-booking.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Vehicle" required>
                <Select
                  value={form.vehicleId}
                  onChange={(event) => set("vehicleId", event.target.value)}
                  required
                >
                  <option value="">Select available vehicle</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.plateNumber} — {vehicle.make} {vehicle.model} (
                      {VEHICLE_TYPE_LABELS[vehicle.type] ?? vehicle.type}, {formatNumber(vehicle.capacityKg)} kg)
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Driver" required>
                <Select
                  value={form.driverId}
                  onChange={(event) => set("driverId", event.target.value)}
                  required
                >
                  <option value="">Select available driver</option>
                  {drivers.map((driver) => (
                    <option key={driver.id} value={driver.id}>
                      {driver.user.name} · {driver.licenseNumber}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Origin city" required>
                <Select
                  value={form.originName}
                  onChange={(event) => chooseCity("origin", event.target.value)}
                  required
                >
                  <option value="">Select origin</option>
                  {cities.map((city) => (
                    <option key={city.name} value={city.name}>
                      {city.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Destination city" required>
                <Select
                  value={form.destinationName}
                  onChange={(event) => chooseCity("destination", event.target.value)}
                  required
                >
                  <option value="">Select destination</option>
                  {cities.map((city) => (
                    <option key={city.name} value={city.name}>
                      {city.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Scheduled start" required>
                <Input
                  type="datetime-local"
                  value={form.scheduledStart}
                  onChange={(event) => set("scheduledStart", event.target.value)}
                  required
                />
              </Field>
              <Field label="Distance (km)" hint="Auto-estimated from city coordinates.">
                <Input
                  type="number"
                  min={0}
                  value={form.distanceKm}
                  onChange={(event) => set("distanceKm", event.target.value)}
                  placeholder="Auto"
                />
              </Field>
              <Field label="Cargo description">
                <Input
                  value={form.cargoDescription}
                  onChange={(event) => set("cargoDescription", event.target.value)}
                  placeholder="Textile bales"
                />
              </Field>
              <Field label="Cargo weight (kg)">
                <Input
                  type="number"
                  min={0}
                  value={form.cargoWeightKg}
                  onChange={(event) => set("cargoWeightKg", event.target.value)}
                  placeholder="2500"
                />
              </Field>
            </div>

            <Field label="Dispatch notes">
              <Textarea
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
                placeholder="Loading instructions, gate pass or special handling…"
                rows={2}
              />
            </Field>

            {vehicles.length === 0 || drivers.length === 0 ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                {vehicles.length === 0
                  ? "No vehicles are currently available. Free a vehicle from maintenance first. "
                  : ""}
                {drivers.length === 0 ? "No drivers are currently available for assignment." : ""}
              </div>
            ) : null}

            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Dispatching…" : "Dispatch trip"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
