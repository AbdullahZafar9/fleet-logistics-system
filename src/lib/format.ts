import { format, formatDistanceToNow } from "date-fns";

export function formatCurrency(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatNumber(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-PK").format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(value: Date | string | null | undefined, pattern = "dd MMM yyyy") {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, pattern);
}

export function formatDateTime(value: Date | string | null | undefined) {
  return formatDate(value, "dd MMM yyyy, h:mm a");
}

export function timeAgo(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

export function titleCase(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export const ROLE_META: Record<string, { label: string; className: string }> = {
  ADMIN: { label: "Admin", className: "border-indigo-200 bg-indigo-50 text-indigo-700" },
  DISPATCHER: { label: "Dispatcher", className: "border-sky-200 bg-sky-50 text-sky-700" },
  DRIVER: { label: "Driver", className: "border-amber-200 bg-amber-50 text-amber-700" },
};

export const VEHICLE_STATUS_META: Record<string, { label: string; className: string }> = {
  AVAILABLE: {
    label: "Available",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  ON_TRIP: { label: "On trip", className: "border-sky-200 bg-sky-50 text-sky-700" },
  MAINTENANCE: {
    label: "Maintenance",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  OUT_OF_SERVICE: {
    label: "Out of service",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

export const DRIVER_STATUS_META: Record<string, { label: string; className: string }> = {
  AVAILABLE: {
    label: "Available",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  ON_TRIP: { label: "On trip", className: "border-sky-200 bg-sky-50 text-sky-700" },
  ON_LEAVE: { label: "On leave", className: "border-amber-200 bg-amber-50 text-amber-700" },
  INACTIVE: { label: "Inactive", className: "border-slate-200 bg-slate-100 text-slate-600" },
};

export const TRIP_STATUS_META: Record<string, { label: string; className: string }> = {
  SCHEDULED: { label: "Scheduled", className: "border-sky-200 bg-sky-50 text-sky-700" },
  IN_PROGRESS: {
    label: "In progress",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  COMPLETED: {
    label: "Completed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  CANCELLED: { label: "Cancelled", className: "border-rose-200 bg-rose-50 text-rose-700" },
};

export const MAINTENANCE_STATUS_META: Record<string, { label: string; className: string }> = {
  SCHEDULED: { label: "Scheduled", className: "border-sky-200 bg-sky-50 text-sky-700" },
  IN_PROGRESS: {
    label: "In progress",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  COMPLETED: {
    label: "Completed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  OVERDUE: { label: "Overdue", className: "border-rose-200 bg-rose-50 text-rose-700" },
  CANCELLED: { label: "Cancelled", className: "border-slate-200 bg-slate-100 text-slate-600" },
};

export const MAINTENANCE_TYPE_LABELS: Record<string, string> = {
  PREVENTIVE: "Preventive",
  REPAIR: "Repair",
  INSPECTION: "Inspection",
  OIL_CHANGE: "Oil change",
  TYRES: "Tyres",
  OTHER: "Other",
};

export const VEHICLE_TYPE_LABELS: Record<string, string> = {
  TRUCK: "Truck",
  VAN: "Van",
  PICKUP: "Pickup",
  TRAILER: "Trailer",
  BUS: "Bus",
  MINI_TRUCK: "Mini truck",
};
