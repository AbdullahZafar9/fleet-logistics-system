"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  UserCog,
  UserX,
} from "lucide-react";
import { toast } from "sonner";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { formatDate, timeAgo } from "@/lib/format";

type User = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  isActive: boolean;
  createdAt: Date | string;
  lastLoginAt: Date | string | null;
  driverProfile: { id: string; licenseNumber: string; status: string } | null;
  _count: { notifications: number };
};

type FormState = {
  name: string;
  email: string;
  phone: string;
  role: string;
  password: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  phone: "",
  role: "DISPATCHER",
  password: "",
};

export function UsersClient({ users, currentUserId }: { users: User[]; currentUserId: string }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch =
        !term || `${user.name} ${user.email} ${user.phone ?? ""}`.toLowerCase().includes(term);
      const matchesRole = roleFilter === "ALL" || user.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setOpen(true);
  }

  function openEdit(user: User) {
    setEditing(user);
    setForm({
      name: user.name,
      email: user.email,
      phone: user.phone ?? "",
      role: user.role,
      password: "",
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

    try {
      const response = await fetch(editing ? `/api/users/${editing.id}` : "/api/users", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing
            ? {
                name: form.name.trim(),
                phone: form.phone.trim() || null,
                role: form.role,
              }
            : {
                name: form.name.trim(),
                email: form.email.trim().toLowerCase(),
                phone: form.phone.trim() || null,
                role: form.role,
                password: form.password,
              },
        ),
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(result.error ?? "Unable to save the user.");
        return;
      }

      toast.success(editing ? "User updated." : "User account created.");
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(user: User) {
    const action = user.isActive ? "deactivate" : "reactivate";
    if (!window.confirm(`${action === "deactivate" ? "Deactivate" : "Reactivate"} ${user.name}?`)) {
      return;
    }

    const response = await fetch(`/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !user.isActive }),
    });
    const result = (await response.json()) as { error?: string };

    if (!response.ok) {
      toast.error(result.error ?? "Unable to update the account.");
      return;
    }

    toast.success(user.isActive ? "Account deactivated." : "Account reactivated.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search name, email or phone…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
              className="w-36"
            >
              <option value="ALL">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="DISPATCHER">Dispatcher</option>
              <option value="DRIVER">Driver</option>
            </Select>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add user
            </Button>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/70">
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="hidden md:table-cell">Phone</TableHead>
              <TableHead className="hidden lg:table-cell">Last sign-in</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar name={user.name} />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {user.name}
                        {user.id === currentUserId ? (
                          <span className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold uppercase text-amber-700">
                            you
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-slate-500">{user.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <StatusBadge kind="role" value={user.role} />
                  {user.driverProfile ? (
                    <p className="mt-1 text-[10px] text-slate-400">
                      {user.driverProfile.licenseNumber}
                    </p>
                  ) : null}
                </TableCell>
                <TableCell className="hidden md:table-cell text-xs text-slate-600">
                  {user.phone ?? "—"}
                </TableCell>
                <TableCell className="hidden lg:table-cell text-[11px] text-slate-500">
                  {user.lastLoginAt ? timeAgo(user.lastLoginAt) : "Never"}
                  <span className="block text-[10px] text-slate-400">
                    Joined {formatDate(user.createdAt)}
                  </span>
                </TableCell>
                <TableCell>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                      user.isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {user.isActive ? "Active" : "Inactive"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="User actions">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {user.role === "DRIVER" ? (
                        <DropdownMenuItem asChild>
                          <Link href="/drivers">
                            <UserCog className="h-4 w-4" /> Manage in drivers
                          </Link>
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onSelect={() => openEdit(user)}>
                          <Pencil className="h-4 w-4" /> Edit user
                        </DropdownMenuItem>
                      )}
                      {user.id !== currentUserId ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => toggleActive(user)}
                            className={
                              user.isActive
                                ? "text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                                : "text-emerald-600 focus:bg-emerald-50 focus:text-emerald-700"
                            }
                          >
                            {user.isActive ? (
                              <>
                                <UserX className="h-4 w-4" /> Deactivate
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-4 w-4" /> Reactivate
                              </>
                            )}
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
          <span>
            Showing {filtered.length} of {users.length} accounts
          </span>
          <span>Drivers are created from the Drivers module</span>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Role permissions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {[
            {
              role: "Admin",
              icon: ShieldCheck,
              tone: "bg-slate-900 text-amber-400",
              points: ["Full fleet, driver & user control", "Delete vehicles and maintenance records", "Access every report and export"],
            },
            {
              role: "Dispatcher",
              icon: UserCog,
              tone: "bg-sky-100 text-sky-700",
              points: ["Create and dispatch trips", "Manage vehicles, fuel & maintenance", "Run operational reports"],
            },
            {
              role: "Driver",
              icon: KeyRound,
              tone: "bg-amber-100 text-amber-700",
              points: ["See only assigned trips", "Start, track and complete deliveries", "Log fuel for own trips"],
            },
          ].map((item) => (
            <div key={item.role} className="rounded-lg border border-slate-200 p-4">
              <span className={`inline-flex rounded-lg p-2 ${item.tone}`}>
                <item.icon className="h-4 w-4" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-slate-900">{item.role}</p>
              <ul className="mt-2 space-y-1.5">
                {item.points.map((point) => (
                  <li key={point} className="flex gap-1.5 text-[11px] text-slate-500">
                    <ShieldOff className="mt-0.5 h-3 w-3 shrink-0 text-slate-300" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit user" : "Add user"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update profile details and role. Changes apply on the next request."
                : "Create an admin or dispatcher account. Driver accounts are created in the Drivers module."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Full name" required>
              <Input
                value={form.name}
                onChange={(event) => set("name", event.target.value)}
                required
              />
            </Field>

            {!editing ? (
              <Field label="Email" required>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(event) => set("email", event.target.value)}
                  required
                />
              </Field>
            ) : null}

            <div className="grid grid-cols-2 gap-4">
              <Field label="Phone">
                <Input
                  value={form.phone}
                  onChange={(event) => set("phone", event.target.value)}
                  placeholder="+92 300 1234567"
                />
              </Field>
              <Field label="Role" required>
                <Select value={form.role} onChange={(event) => set("role", event.target.value)}>
                  <option value="DISPATCHER">Dispatcher</option>
                  <option value="ADMIN">Admin</option>
                </Select>
              </Field>
            </div>

            {!editing ? (
              <Field label="Password" required hint="Minimum 8 characters. Share securely with the user.">
                <Input
                  type="password"
                  value={form.password}
                  onChange={(event) => set("password", event.target.value)}
                  minLength={8}
                  required
                />
              </Field>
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
                {saving ? "Saving…" : editing ? "Save changes" : "Create user"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
