"use client";

import dynamic from "next/dynamic";
import { Loader2, MapPinned } from "lucide-react";

import type { MapTrip } from "./types";

const FleetMap = dynamic(() => import("./fleet-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin" />
      <p className="text-xs font-medium">Loading map tiles…</p>
    </div>
  ),
});

export function MapPanel({
  trips,
  showRouteLabels = true,
  className,
}: {
  trips: MapTrip[];
  showRouteLabels?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden ${className ?? "h-full w-full"}`}>
      {trips.length === 0 ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500">
          <MapPinned className="h-6 w-6" />
          <p className="text-xs font-medium">No live vehicles to display</p>
          <p className="text-[11px] text-slate-400">Positions appear when trips are in progress.</p>
        </div>
      ) : null}
      <FleetMap trips={trips} showRouteLabels={showRouteLabels} />
    </div>
  );
}
