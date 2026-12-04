import { Badge } from "@/components/ui/badge";
import {
  DRIVER_STATUS_META,
  MAINTENANCE_STATUS_META,
  TRIP_STATUS_META,
  VEHICLE_STATUS_META,
  ROLE_META,
} from "@/lib/format";

const MAPS = {
  vehicle: VEHICLE_STATUS_META,
  trip: TRIP_STATUS_META,
  driver: DRIVER_STATUS_META,
  maintenance: MAINTENANCE_STATUS_META,
  role: ROLE_META,
} as const;

type Kind = keyof typeof MAPS;

export function StatusBadge({ kind, value, className }: { kind: Kind; value: string; className?: string }) {
  const meta = MAPS[kind][value] ?? { label: value, className: "" };

  return (
    <Badge className={`border ${meta.className} ${className ?? ""}`}>{meta.label}</Badge>
  );
}
