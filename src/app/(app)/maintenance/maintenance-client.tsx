"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Wrench,
  XCircle,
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
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/shared/form-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatCurrency, formatDate, formatNumber, MAINTENANCE_TYPE_LABELS } from "@/lib/format";
import { MAINTENANCE_STATUSES, MAINTENANCE_TYPES } from "@/lib/constants";

type MaintenanceRecord = {
  id: string;
  type: string;
  description: string;
  scheduledDate: Date | string;
  completedDate: Date | string | null;
  cost: number | null;
  vendor: string | null;
  odometerKm: number | null;
  status: string;
  notes: string | null;
  vehicleId: string;
  vehicle: { plateNumber: string; make: string; model: string; odometerKm: number };
  createdBy: { name: string } | null;
};

type VehicleOption = {
  id: string;
  plateNumber: string;
  make: string;
  model: string;
  odometerKm: number;
};

type FormState = {
  vehicleId: string;
  type: string;
  description: string;
  scheduledDate: string;
  cost: string;
  vendor: string;
  odometerKm: string;
  status: string;
  notes: string;
};

function toDateInput(value: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function todayInput() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

const EMPTY_FORM: FormState = {
  vehicleId: "",
  type: "PREVENTIVE",
  description: "",
  scheduledDate: todayInput(),
  cost: "",
  vendor: "",
  odometerKm: "",
  status: "SCHEDULED",
  notes: "",
};

export function MaintenanceClient({
  records,
  vehicles,
  isAdmin,
}: {
  records: MaintenanceRecord[];
  vehicles: VehicleOption[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceRecord | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return records.filter((record) => {
      const matchesSearch =
        !term ||
        `${record.vehicle.plateNumber} ${record.description} ${record.vendor ?? ""} ${record.type}`
          .toLowerCase()
          .includes(term);
      const matchesStatus = status === "ALL" || record.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [records, search, status]);

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, scheduledDate: todayInput() });
    setError(null);
    setOpen(true);
  }

  function openEdit(record: MaintenanceRecord) {
    setEditing(record);
    setForm({
      vehicleId: record.vehicleId,
      type: record.type,
      description: record.description,
      scheduledDate: toDateInput(record.scheduledDate),
      cost: record.cost ? String(record.cost) : "",
      vendor: record.vendor ?? "",
      odometerKm: record.odometerKm ? String(record.odometerKm) : "",
      status: record.status,
      notes: record.notes ?? "",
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

    const payload: Record<string, unknown> = {
      vehicleId: form.vehicleId,
      type: form.type,
      description: form.description.trim(),
      scheduledDate: form.scheduledDate,
      cost: form.cost ? Number(form.cost) : null,
      vendor: form.vendor.trim() || null,
      odometerKm: form.odometerKm ? Number(form.odometerKm) : null,
      status: form.status,
      notes: form.notes.trim() || null,
    };

    if (editing) delete payload.vehicleId;

    try {
      const response = await fetch(
        editing ? `/api/maintenance/${editing.id}` : "/api/maintenance",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "Unable to save the maintenance record.");
        return;
      }

      toast.success(editing ? "Maintenance updated." : "Maintenance scheduled.", {
        description: editing ? form.description : "Vehicle availability will update with the job status.",
      });
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(record: MaintenanceRecord, nextStatus: string) {
    const response = await fetch(`/api/maintenance/${record.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      toast.error(result.error ?? "Unable to update the maintenance status.");
      return;
    }

    toast.success(`Maintenance marked ${nextStatus.toLowerCase().replaceAll("_", " ")}.`);
    router.refresh();
  }

  async function handleDelete(record: MaintenanceRecord) {
    if (!window.confirm("Delete this maintenance record?")) return;

    const response = await fetch(`/api/maintenance/${record.id}`, { method: "DELETE" });
    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      toast.error(result.error ?? "Unable to delete the record.");
      return;
    }

    toast.success("Maintenance record deleted.");
    router.refresh();
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search vehicle, job or vendor…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-40">
            <option value="ALL">All statuses</option>
            {MAINTENANCE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Schedule maintenance
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Wrench}
            title="No maintenance records"
            description={
              records.length === 0
                ? "Schedule preventive service to keep the fleet road-ready."
                : "Try a different search term or status filter."
            }
            action={
              <Button onClick={openCreate} variant="outline">
                <Plus className="h-4 w-4" /> Schedule maintenance
              </Button>
            }
          />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/70">
              <TableHead>Vehicle</TableHead>
              <TableHead>Job</TableHead>
              <TableHead className="hidden md:table-cell">Scheduled</TableHead>
              <TableHead className="hidden lg:table-cell">Vendor</TableHead>
              <TableHead className="hidden sm:table-cell">Cost</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((record) => {
              const overdue =
                record.status === "OVERDUE" ||
                (record.status === "SCHEDULED" && new Date(record.scheduledDate) < new Date());

              return (
                <TableRow key={record.id} className={overdue ? "bg-rose-50/30" : undefined}>
                  <TableCell>
                    <p className="text-xs font-semibold text-slate-900">
                      {record.vehicle.plateNumber}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {record.vehicle.make} {record.vehicle.model}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium text-slate-800">{record.description}</p>
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">
                      {MAINTENANCE_TYPE_LABELS[record.type] ?? record.type}
                      {record.odometerKm ? ` · ${formatNumber(record.odometerKm)} km` : ""}
                    </p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <span className={`text-xs ${overdue ? "font-medium text-rose-700" : "text-slate-600"}`}>
                      {formatDate(record.scheduledDate)}
                    </span>
                    {record.completedDate ? (
                      <p className="text-[10px] text-emerald-600">
                        Done {formatDate(record.completedDate)}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-xs text-slate-600">
                    {record.vendor ?? "—"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs text-slate-700">
                    {record.cost ? formatCurrency(record.cost) : "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge kind="maintenance" value={record.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Maintenance actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEdit(record)}>
                          <Pencil className="h-4 w-4" /> Edit record
                        </DropdownMenuItem>
                        {record.status === "SCHEDULED" || record.status === "OVERDUE" ? (
                          <DropdownMenuItem onSelect={() => updateStatus(record, "IN_PROGRESS")}>
                            <Play className="h-4 w-4" /> Start job
                          </DropdownMenuItem>
                        ) : null}
                        {record.status === "IN_PROGRESS" ? (
                          <DropdownMenuItem onSelect={() => updateStatus(record, "COMPLETED")}>
                            <CheckCircle2 className="h-4 w-4" /> Mark completed
                          </DropdownMenuItem>
                        ) : null}
                        {record.status !== "COMPLETED" && record.status !== "CANCELLED" ? (
                          <DropdownMenuItem onSelect={() => updateStatus(record, "CANCELLED")}>
                            <XCircle className="h-4 w-4" /> Cancel job
                          </DropdownMenuItem>
                        ) : null}
                        {isAdmin ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => handleDelete(record)}
                              className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" /> Delete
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
          Showing {filtered.length} of {records.length} records
        </span>
        <span>Starting a job marks the vehicle as in maintenance</span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit maintenance" : "Schedule maintenance"}</DialogTitle>
            <DialogDescription>
              Marking a job in progress removes the vehicle from the dispatch pool automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Vehicle" required>
                <Select
                  value={form.vehicleId}
                  onChange={(event) => {
                    const vehicle = vehicles.find((item) => item.id === event.target.value);
                    setForm((current) => ({
                      ...current,
                      vehicleId: event.target.value,
                      odometerKm:
                        vehicle && !current.odometerKm
                          ? String(vehicle.odometerKm)
                          : current.odometerKm,
                    }));
                  }}
                  required
                  disabled={Boolean(editing)}
                >
                  <option value="">Select vehicle</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.plateNumber} — {vehicle.make} {vehicle.model}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Service type" required>
                <Select value={form.type} onChange={(event) => set("type", event.target.value)}>
                  {MAINTENANCE_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {MAINTENANCE_TYPE_LABELS[value]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Description" required className="sm:col-span-2">
                <Input
                  value={form.description}
                  onChange={(event) => set("description", event.target.value)}
                  placeholder="Engine oil and filter replacement"
                  required
                />
              </Field>
              <Field label="Scheduled date" required>
                <Input
                  type="date"
                  value={form.scheduledDate}
                  onChange={(event) => set("scheduledDate", event.target.value)}
                  required
                />
              </Field>
              <Field label="Status">
                <Select value={form.status} onChange={(event) => set("status", event.target.value)}>
                  {MAINTENANCE_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {value.replaceAll("_", " ")}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Vendor">
                <Input
                  value={form.vendor}
                  onChange={(event) => set("vendor", event.target.value)}
                  placeholder="Hino Care"
                />
              </Field>
              <Field label="Cost (PKR)">
                <Input
                  type="number"
                  min={0}
                  value={form.cost}
                  onChange={(event) => set("cost", event.target.value)}
                  placeholder="45000"
                />
              </Field>
              <Field label="Odometer (km)">
                <Input
                  type="number"
                  min={0}
                  value={form.odometerKm}
                  onChange={(event) => set("odometerKm", event.target.value)}
                />
              </Field>
            </div>

            <Field label="Workshop notes">
              <Textarea
                value={form.notes}
                onChange={(event) => set("notes", event.target.value)}
                placeholder="Parts required, approval reference…"
                rows={2}
              />
            </Field>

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
                {saving ? "Saving…" : editing ? "Save changes" : "Schedule job"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
