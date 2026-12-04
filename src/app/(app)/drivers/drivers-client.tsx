"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IdCard,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { Avatar } from "@/components/ui/avatar";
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
import { formatDate } from "@/lib/format";
import { DRIVER_STATUSES } from "@/lib/constants";

type Driver = {
  id: string;
  userId: string;
  licenseNumber: string;
  licenseExpiry: Date | string;
  phone: string;
  address: string | null;
  emergencyContact: string | null;
  status: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    isActive: boolean;
    avatarUrl: string | null;
  };
  _count: { trips: number };
};

type FormState = {
  name: string;
  email: string;
  phone: string;
  password: string;
  licenseNumber: string;
  licenseExpiry: string;
  address: string;
  emergencyContact: string;
  status: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  phone: "",
  password: "",
  licenseNumber: "",
  licenseExpiry: "",
  address: "",
  emergencyContact: "",
  status: "AVAILABLE",
};

function toDateInput(value: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function DriversClient({
  drivers,
  isAdmin,
  now,
}: {
  drivers: Driver[];
  isAdmin: boolean;
  now: number;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Driver | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return drivers.filter((driver) => {
      const matchesSearch =
        !term ||
        `${driver.user.name} ${driver.user.email} ${driver.licenseNumber} ${driver.phone}`
          .toLowerCase()
          .includes(term);
      const matchesStatus = status === "ALL" || driver.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [drivers, search, status]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setOpen(true);
  }

  function openEdit(driver: Driver) {
    setEditing(driver);
    setForm({
      name: driver.user.name,
      email: driver.user.email,
      phone: driver.phone,
      password: "",
      licenseNumber: driver.licenseNumber,
      licenseExpiry: toDateInput(driver.licenseExpiry),
      address: driver.address ?? "",
      emergencyContact: driver.emergencyContact ?? "",
      status: driver.status,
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
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      licenseNumber: form.licenseNumber.trim(),
      licenseExpiry: form.licenseExpiry,
      address: form.address.trim() || null,
      emergencyContact: form.emergencyContact.trim() || null,
      status: form.status,
    };

    if (!editing) {
      if (form.password) payload.password = form.password;
    }

    try {
      const response = await fetch(editing ? `/api/drivers/${editing.id}` : "/api/drivers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "Unable to save the driver.");
        return;
      }

      toast.success(editing ? "Driver profile updated." : "Driver account created.", {
        description: editing ? form.name : `Default password: Driver@123 (if left blank)`,
      });
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(driver: Driver) {
    if (
      !window.confirm(
        `Deactivate ${driver.user.name}? They will lose access and cannot be assigned new trips.`,
      )
    ) {
      return;
    }

    const response = await fetch(`/api/drivers/${driver.id}`, { method: "DELETE" });
    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      toast.error(result.error ?? "Unable to deactivate this driver.");
      return;
    }

    toast.success(`${driver.user.name} deactivated.`);
    router.refresh();
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search driver, email or licence…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-40">
            <option value="ALL">All statuses</option>
            {DRIVER_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add driver
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={UserRound}
            title="No drivers found"
            description={
              drivers.length === 0
                ? "Create driver accounts so trips can be assigned."
                : "Try a different search term or filter."
            }
            action={
              <Button onClick={openCreate} variant="outline">
                <Plus className="h-4 w-4" /> Add driver
              </Button>
            }
          />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/70">
              <TableHead>Driver</TableHead>
              <TableHead>Licence</TableHead>
              <TableHead className="hidden md:table-cell">Contact</TableHead>
              <TableHead className="hidden lg:table-cell">Licence expiry</TableHead>
              <TableHead className="hidden xl:table-cell">Trips</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((driver) => {
              const expiry = new Date(driver.licenseExpiry);
              const expiringSoon = expiry.getTime() - now < 60 * 24 * 60 * 60 * 1000;

              return (
                <TableRow key={driver.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar name={driver.user.name} src={driver.user.avatarUrl} />
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{driver.user.name}</p>
                        <p className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Mail className="h-3 w-3" /> {driver.user.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <IdCard className="h-3.5 w-3.5 text-slate-400" />
                      {driver.licenseNumber}
                    </span>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <Phone className="h-3 w-3 text-slate-400" /> {driver.phone}
                    </span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <span
                      className={`text-xs ${
                        expiringSoon ? "font-medium text-amber-700" : "text-slate-600"
                      }`}
                    >
                      {formatDate(driver.licenseExpiry)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-xs text-slate-600">
                    {driver._count.trips}
                  </TableCell>
                  <TableCell>
                    <StatusBadge kind="driver" value={driver.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Driver actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => openEdit(driver)}>
                          <Pencil className="h-4 w-4" /> Edit profile
                        </DropdownMenuItem>
                        {isAdmin ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => handleDeactivate(driver)}
                              className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" /> Deactivate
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
          Showing {filtered.length} of {drivers.length} drivers
        </span>
        <span>Driver accounts sign in with their email</span>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit driver" : "Add driver"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the driver profile. Email is used as the sign-in username."
                : "This creates both a user account and a driver profile."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required>
                <Input
                  value={form.name}
                  onChange={(event) => set("name", event.target.value)}
                  placeholder="Muhammad Bilal"
                  required
                />
              </Field>
              <Field label="Email" required>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(event) => set("email", event.target.value)}
                  placeholder="driver@fleetflow.pk"
                  required
                />
              </Field>
              <Field label="Phone" required>
                <Input
                  value={form.phone}
                  onChange={(event) => set("phone", event.target.value)}
                  placeholder="+92 300 1234567"
                  required
                />
              </Field>
              {!editing ? (
                <Field label="Initial password" hint="Leave blank to use Driver@123.">
                  <Input
                    type="password"
                    value={form.password}
                    onChange={(event) => set("password", event.target.value)}
                    placeholder="At least 8 characters"
                    minLength={8}
                  />
                </Field>
              ) : (
                <Field label="Duty status">
                  <Select value={form.status} onChange={(event) => set("status", event.target.value)}>
                    {DRIVER_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value.replaceAll("_", " ")}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Licence number" required>
                <Input
                  value={form.licenseNumber}
                  onChange={(event) => set("licenseNumber", event.target.value)}
                  placeholder="LHR-DL-44821"
                  required
                />
              </Field>
              <Field label="Licence expiry" required>
                <Input
                  type="date"
                  value={form.licenseExpiry}
                  onChange={(event) => set("licenseExpiry", event.target.value)}
                  required
                />
              </Field>
              {!editing ? (
                <Field label="Duty status">
                  <Select value={form.status} onChange={(event) => set("status", event.target.value)}>
                    {DRIVER_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value.replaceAll("_", " ")}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}
              <Field label="Emergency contact">
                <Input
                  value={form.emergencyContact}
                  onChange={(event) => set("emergencyContact", event.target.value)}
                  placeholder="+92 300 9988776"
                />
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <Input
                  value={form.address}
                  onChange={(event) => set("address", event.target.value)}
                  placeholder="Township, Lahore"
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
                {saving ? "Saving…" : editing ? "Save changes" : "Create driver"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
