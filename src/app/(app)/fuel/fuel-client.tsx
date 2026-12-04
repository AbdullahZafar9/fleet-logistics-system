"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Droplets, Fuel, Plus, Search, Trash2 } from "lucide-react";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field } from "@/components/shared/form-field";
import { EmptyState } from "@/components/shared/empty-state";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import type { SessionRole } from "@/lib/jwt";

type FuelLog = {
  id: string;
  logDate: Date | string;
  liters: number;
  pricePerLiter: number;
  totalCost: number;
  odometerKm: number;
  stationName: string | null;
  createdById: string;
  vehicle: { plateNumber: string; make: string; model: string };
  trip: { tripNumber: string; originName: string; destinationName: string } | null;
  createdBy: { name: string };
};

type VehicleOption = {
  id: string;
  plateNumber: string;
  make: string;
  model: string;
  odometerKm: number;
};

type TripOption = {
  id: string;
  tripNumber: string;
  vehicleId: string;
  originName: string;
  destinationName: string;
};

type FormState = {
  vehicleId: string;
  tripId: string;
  logDate: string;
  liters: string;
  pricePerLiter: string;
  odometerKm: string;
  stationName: string;
  notes: string;
};

function todayInput() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

const EMPTY_FORM: FormState = {
  vehicleId: "",
  tripId: "",
  logDate: todayInput(),
  liters: "",
  pricePerLiter: "285",
  odometerKm: "",
  stationName: "",
  notes: "",
};

export function FuelClient({
  logs,
  vehicles,
  trips,
  role,
  currentUserId,
}: {
  logs: FuelLog[];
  vehicles: VehicleOption[];
  trips: TripOption[];
  role: SessionRole;
  currentUserId: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesSearch =
        !term ||
        `${log.vehicle.plateNumber} ${log.stationName ?? ""} ${log.trip?.tripNumber ?? ""} ${log.createdBy.name}`
          .toLowerCase()
          .includes(term);
      const matchesVehicle = vehicleFilter === "ALL" || log.vehicle.plateNumber === vehicleFilter;
      return matchesSearch && matchesVehicle;
    });
  }, [logs, search, vehicleFilter]);

  const formTrips = trips.filter((trip) => !form.vehicleId || trip.vehicleId === form.vehicleId);
  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === form.vehicleId);
  const estimatedTotal =
    Number(form.liters || 0) * Number(form.pricePerLiter || 0);

  function openCreate() {
    setForm({ ...EMPTY_FORM, logDate: todayInput() });
    setError(null);
    setOpen(true);
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/fuel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId: form.vehicleId,
          tripId: form.tripId || null,
          logDate: form.logDate,
          liters: Number(form.liters),
          pricePerLiter: Number(form.pricePerLiter),
          odometerKm: Number(form.odometerKm),
          stationName: form.stationName || null,
          notes: form.notes || null,
        }),
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "Unable to save the fuel log.");
        return;
      }

      toast.success("Fuel log recorded.", {
        description: `${form.liters} L for ${formatCurrency(estimatedTotal)}.`,
      });
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(log: FuelLog) {
    if (!window.confirm("Delete this fuel log?")) return;

    const response = await fetch(`/api/fuel/${log.id}`, { method: "DELETE" });
    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      toast.error(result.error ?? "Unable to delete the fuel log.");
      return;
    }

    toast.success("Fuel log deleted.");
    router.refresh();
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search vehicle, station or trip…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={vehicleFilter} onChange={(event) => setVehicleFilter(event.target.value)} className="w-44">
            <option value="ALL">All vehicles</option>
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.plateNumber}>
                {vehicle.plateNumber}
              </option>
            ))}
          </Select>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Log fuel
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Fuel}
            title="No fuel logs found"
            description={
              logs.length === 0
                ? "Record your first fill-up to start tracking fuel spend."
                : "Try adjusting the search or vehicle filter."
            }
            action={
              <Button onClick={openCreate} variant="outline">
                <Plus className="h-4 w-4" /> Log fuel
              </Button>
            }
          />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/70">
              <TableHead>Date</TableHead>
              <TableHead>Vehicle</TableHead>
              <TableHead className="hidden md:table-cell">Trip</TableHead>
              <TableHead className="hidden lg:table-cell">Station</TableHead>
              <TableHead>Litres</TableHead>
              <TableHead className="hidden sm:table-cell">Price/L</TableHead>
              <TableHead>Total</TableHead>
              <TableHead className="hidden xl:table-cell">Odometer</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((log) => {
              const canDelete = role !== "DRIVER" || log.createdById === currentUserId;
              return (
                <TableRow key={log.id}>
                  <TableCell className="text-xs text-slate-600">{formatDate(log.logDate)}</TableCell>
                  <TableCell>
                    <p className="text-xs font-semibold text-slate-900">{log.vehicle.plateNumber}</p>
                    <p className="text-[10px] text-slate-500">
                      {log.vehicle.make} {log.vehicle.model}
                    </p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-slate-600">
                    {log.trip ? (
                      <>
                        <span className="font-medium text-slate-800">{log.trip.tripNumber}</span>
                        <span className="block text-[10px] text-slate-400">
                          {log.trip.originName} → {log.trip.destinationName}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-xs text-slate-600">
                    {log.stationName ?? "—"}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-700">
                      <Droplets className="h-3 w-3 text-sky-500" />
                      {formatNumber(log.liters)} L
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs text-slate-600">
                    {formatCurrency(log.pricePerLiter)}
                  </TableCell>
                  <TableCell className="text-xs font-semibold text-slate-900">
                    {formatCurrency(log.totalCost)}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-xs text-slate-600">
                    {formatNumber(log.odometerKm)} km
                  </TableCell>
                  <TableCell className="text-right">
                    {canDelete ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(log)}
                        aria-label="Delete fuel log"
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : (
                      <span className="text-[10px] text-slate-400">—</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
        <span>
          Showing {filtered.length} of {logs.length} logs
        </span>
        <span>
          {formatNumber(filtered.reduce((sum, log) => sum + log.liters, 0))} L ·{" "}
          {formatCurrency(filtered.reduce((sum, log) => sum + log.totalCost, 0))}
        </span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Log a fuel fill-up</DialogTitle>
            <DialogDescription>
              The odometer is updated automatically if the reading is higher than the vehicle record.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Vehicle" required>
                <Select
                  value={form.vehicleId}
                  onChange={(event) => {
                    const vehicleId = event.target.value;
                    const vehicle = vehicles.find((item) => item.id === vehicleId);
                    setForm((current) => ({
                      ...current,
                      vehicleId,
                      tripId: "",
                      odometerKm: vehicle ? String(vehicle.odometerKm) : current.odometerKm,
                    }));
                  }}
                  required
                >
                  <option value="">Select vehicle</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.plateNumber} — {vehicle.make} {vehicle.model}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Linked trip" hint="Optional, but improves cost reporting.">
                <Select value={form.tripId} onChange={(event) => set("tripId", event.target.value)}>
                  <option value="">No specific trip</option>
                  {formTrips.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.tripNumber} · {trip.originName} → {trip.destinationName}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Date" required>
                <Input
                  type="date"
                  value={form.logDate}
                  onChange={(event) => set("logDate", event.target.value)}
                  required
                />
              </Field>
              <Field label="Odometer (km)" required>
                <Input
                  type="number"
                  min={0}
                  value={form.odometerKm}
                  onChange={(event) => set("odometerKm", event.target.value)}
                  required
                />
              </Field>
              <Field label="Litres" required>
                <Input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={form.liters}
                  onChange={(event) => set("liters", event.target.value)}
                  placeholder="45"
                  required
                />
              </Field>
              <Field label="Price per litre (PKR)" required>
                <Input
                  type="number"
                  step="0.5"
                  min={1}
                  value={form.pricePerLiter}
                  onChange={(event) => set("pricePerLiter", event.target.value)}
                  required
                />
              </Field>
              <Field label="Station">
                <Input
                  value={form.stationName}
                  onChange={(event) => set("stationName", event.target.value)}
                  placeholder="PSO, Shell, Total Parco…"
                />
              </Field>
              <Field label="Estimated total">
                <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900">
                  {formatCurrency(estimatedTotal)}
                </div>
              </Field>
            </div>

            <Field label="Notes">
              <Input
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
                placeholder="Receipt number or remarks"
              />
            </Field>

            {selectedVehicle ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                Vehicle odometer on record: {formatNumber(selectedVehicle.odometerKm)} km
              </p>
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
                {saving ? "Saving…" : "Save fuel log"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
