"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Gauge,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field } from "@/components/shared/form-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDate, formatNumber, VEHICLE_TYPE_LABELS } from "@/lib/format";
import { VEHICLE_STATUSES, VEHICLE_TYPES } from "@/lib/constants";

type Vehicle = {
  id: string;
  plateNumber: string;
  type: string;
  make: string;
  model: string;
  year: number;
  capacityKg: number;
  odometerKm: number;
  status: string;
  insuranceExpiry: Date | string | null;
  imageUrl: string | null;
  _count: { trips: number; maintenance: number; fuelLogs: number };
};

type FormState = {
  plateNumber: string;
  type: string;
  make: string;
  model: string;
  year: string;
  capacityKg: string;
  odometerKm: string;
  status: string;
  insuranceExpiry: string;
  imageUrl: string;
};

const EMPTY_FORM: FormState = {
  plateNumber: "",
  type: "TRUCK",
  make: "",
  model: "",
  year: String(new Date().getFullYear()),
  capacityKg: "",
  odometerKm: "0",
  status: "AVAILABLE",
  insuranceExpiry: "",
  imageUrl: "",
};

function toDateInput(value: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function VehiclesClient({
  vehicles,
  isAdmin,
  now,
}: {
  vehicles: Vehicle[];
  isAdmin: boolean;
  now: number;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return vehicles.filter((vehicle) => {
      const matchesSearch =
        !term ||
        `${vehicle.plateNumber} ${vehicle.make} ${vehicle.model}`.toLowerCase().includes(term);
      const matchesStatus = status === "ALL" || vehicle.status === status;
      const matchesType = type === "ALL" || vehicle.type === type;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [vehicles, search, status, type]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, year: String(new Date().getFullYear()) });
    setError(null);
    setOpen(true);
  }

  function openEdit(vehicle: Vehicle) {
    setEditing(vehicle);
    setForm({
      plateNumber: vehicle.plateNumber,
      type: vehicle.type,
      make: vehicle.make,
      model: vehicle.model,
      year: String(vehicle.year),
      capacityKg: String(vehicle.capacityKg),
      odometerKm: String(vehicle.odometerKm),
      status: vehicle.status,
      insuranceExpiry: toDateInput(vehicle.insuranceExpiry),
      imageUrl: vehicle.imageUrl ?? "",
    });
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

    const payload = {
      plateNumber: form.plateNumber.trim().toUpperCase(),
      type: form.type,
      make: form.make.trim(),
      model: form.model.trim(),
      year: Number(form.year),
      capacityKg: Number(form.capacityKg),
      odometerKm: Number(form.odometerKm),
      status: form.status,
      insuranceExpiry: form.insuranceExpiry || null,
      imageUrl: form.imageUrl.trim() || null,
    };

    try {
      const response = await fetch(editing ? `/api/vehicles/${editing.id}` : "/api/vehicles", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "Unable to save the vehicle.");
        return;
      }

      toast.success(editing ? "Vehicle updated." : "Vehicle added to the fleet.", {
        description: `${payload.plateNumber} · ${payload.make} ${payload.model}`,
      });
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(vehicle: Vehicle) {
    if (!window.confirm(`Delete ${vehicle.plateNumber}? This cannot be undone.`)) return;

    const response = await fetch(`/api/vehicles/${vehicle.id}`, { method: "DELETE" });
    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      toast.error(result.error ?? "Unable to delete the vehicle.");
      return;
    }

    toast.success(`${vehicle.plateNumber} removed from the fleet.`);
    router.refresh();
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search plate, make or model…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-36">
            <option value="ALL">All statuses</option>
            {VEHICLE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
          <Select value={type} onChange={(event) => setType(event.target.value)} className="w-36">
            <option value="ALL">All types</option>
            {VEHICLE_TYPES.map((value) => (
              <option key={value} value={value}>
                {VEHICLE_TYPE_LABELS[value]}
              </option>
            ))}
          </Select>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add vehicle
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Truck}
            title="No vehicles found"
            description={
              vehicles.length === 0
                ? "Add your first vehicle to start dispatching trips."
                : "Try adjusting the search or filters to find a vehicle."
            }
            action={
              <Button onClick={openCreate} variant="outline">
                <Plus className="h-4 w-4" /> Add vehicle
              </Button>
            }
          />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/70">
              <TableHead>Vehicle</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="hidden md:table-cell">Capacity</TableHead>
              <TableHead className="hidden lg:table-cell">Odometer</TableHead>
              <TableHead className="hidden xl:table-cell">Insurance</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((vehicle) => {
              const expiry = vehicle.insuranceExpiry ? new Date(vehicle.insuranceExpiry) : null;
              const expiringSoon =
                expiry && expiry.getTime() - now < 30 * 24 * 60 * 60 * 1000;

              return (
                <TableRow key={vehicle.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-900 text-amber-400">
                        <Truck className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{vehicle.plateNumber}</p>
                        <p className="text-[11px] text-slate-500">
                          {vehicle.make} {vehicle.model} · {vehicle.year}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {VEHICLE_TYPE_LABELS[vehicle.type] ?? vehicle.type}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <span className="text-xs text-slate-600">
                      {formatNumber(vehicle.capacityKg)} kg
                    </span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <Gauge className="h-3 w-3 text-slate-400" />
                      {formatNumber(vehicle.odometerKm)} km
                    </span>
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <span
                      className={`inline-flex items-center gap-1 text-xs ${
                        expiringSoon ? "font-medium text-amber-700" : "text-slate-600"
                      }`}
                    >
                      <CalendarClock className="h-3 w-3" />
                      {formatDate(vehicle.insuranceExpiry)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge kind="vehicle" value={vehicle.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Vehicle actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEdit(vehicle)}>
                          <Pencil className="h-4 w-4" /> Edit vehicle
                        </DropdownMenuItem>
                        {isAdmin ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => handleDelete(vehicle)}
                              className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" /> Delete vehicle
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
        <span>
          Showing {filtered.length} of {vehicles.length} vehicles
        </span>
        <span>Insurance dates drive compliance alerts</span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit vehicle" : "Add vehicle"}</DialogTitle>
            <DialogDescription>
              Keep plate, capacity and odometer accurate — dispatch validation uses these values.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Plate number" required>
                <Input
                  value={form.plateNumber}
                  onChange={(event) => set("plateNumber", event.target.value)}
                  placeholder="KHI-1234"
                  required
                />
              </Field>
              <Field label="Vehicle type" required>
                <Select value={form.type} onChange={(event) => set("type", event.target.value)}>
                  {VEHICLE_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {VEHICLE_TYPE_LABELS[value]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Make" required>
                <Input
                  value={form.make}
                  onChange={(event) => set("make", event.target.value)}
                  placeholder="Hino"
                  required
                />
              </Field>
              <Field label="Model" required>
                <Input
                  value={form.model}
                  onChange={(event) => set("model", event.target.value)}
                  placeholder="500 Series"
                  required
                />
              </Field>
              <Field label="Year" required>
                <Input
                  type="number"
                  min={1990}
                  max={new Date().getFullYear() + 1}
                  value={form.year}
                  onChange={(event) => set("year", event.target.value)}
                  required
                />
              </Field>
              <Field label="Capacity (kg)" required>
                <Input
                  type="number"
                  min={1}
                  value={form.capacityKg}
                  onChange={(event) => set("capacityKg", event.target.value)}
                  placeholder="5000"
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
              <Field label="Status">
                <Select value={form.status} onChange={(event) => set("status", event.target.value)}>
                  {VEHICLE_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {value.replaceAll("_", " ")}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Insurance expiry">
                <Input
                  type="date"
                  value={form.insuranceExpiry}
                  onChange={(event) => set("insuranceExpiry", event.target.value)}
                />
              </Field>
              <Field label="Image URL" hint="Optional — shown in vehicle profiles.">
                <Input
                  type="url"
                  value={form.imageUrl}
                  onChange={(event) => set("imageUrl", event.target.value)}
                  placeholder="https://…"
                />
              </Field>
            </div>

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
                {saving ? "Saving…" : editing ? "Save changes" : "Add vehicle"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
