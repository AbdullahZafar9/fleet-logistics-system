"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BellOff,
  CheckCheck,
  CheckCircle2,
  CircleAlert,
  Route,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

type Notification = {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: Date | string;
};

const TYPE_META: Record<string, { icon: typeof Route; tone: string }> = {
  MAINTENANCE_DUE: { icon: Wrench, tone: "bg-amber-50 text-amber-600" },
  MAINTENANCE_OVERDUE: { icon: CircleAlert, tone: "bg-rose-50 text-rose-600" },
  TRIP_ASSIGNED: { icon: Route, tone: "bg-sky-50 text-sky-600" },
  TRIP_STATUS: { icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600" },
  GENERAL: { icon: BellOff, tone: "bg-slate-100 text-slate-500" },
};

export function NotificationsClient({ notifications }: { notifications: Notification[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(
    () => notifications.filter((notification) => filter === "ALL" || !notification.isRead),
    [notifications, filter],
  );

  async function markAll() {
    setBusy(true);
    try {
      const response = await fetch("/api/notifications", { method: "PATCH" });
      if (!response.ok) throw new Error();
      toast.success("All notifications marked as read.");
      router.refresh();
    } catch {
      toast.error("Unable to mark notifications as read.");
    } finally {
      setBusy(false);
    }
  }

  async function clearRead() {
    setBusy(true);
    try {
      const response = await fetch("/api/notifications", { method: "DELETE" });
      if (!response.ok) throw new Error();
      toast.success("Read notifications cleared.");
      router.refresh();
    } catch {
      toast.error("Unable to clear notifications.");
    } finally {
      setBusy(false);
    }
  }

  async function openNotification(notification: Notification) {
    if (!notification.isRead) {
      await fetch(`/api/notifications/${notification.id}`, { method: "PATCH" });
    }
    if (notification.link) {
      router.push(notification.link);
      router.refresh();
    } else {
      router.refresh();
    }
  }

  async function markOne(notification: Notification) {
    const response = await fetch(`/api/notifications/${notification.id}`, { method: "PATCH" });
    if (!response.ok) {
      toast.error("Unable to update the notification.");
      return;
    }
    router.refresh();
  }

  const unread = notifications.filter((notification) => !notification.isRead).length;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          {(["ALL", "UNREAD"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors",
                filter === value
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800",
              )}
            >
              {value === "ALL" ? "All" : `Unread (${unread})`}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={markAll} disabled={busy || unread === 0}>
            <CheckCheck className="h-3.5 w-3.5" /> Mark all read
          </Button>
          <Button variant="ghost" size="sm" onClick={clearRead} disabled={busy}>
            <Trash2 className="h-3.5 w-3.5" /> Clear read
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={BellOff}
            title={filter === "UNREAD" ? "No unread notifications" : "No notifications yet"}
            description={
              filter === "UNREAD"
                ? "You are all caught up. New dispatch and maintenance alerts will appear here."
                : "Alerts will appear as trips are assigned and maintenance jobs complete."
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filtered.map((notification) => {
            const meta = TYPE_META[notification.type] ?? TYPE_META.GENERAL;
            const Icon = meta.icon;
            return (
              <li
                key={notification.id}
                className={cn(
                  "flex gap-3 px-4 py-4 transition-colors hover:bg-slate-50",
                  !notification.isRead && "bg-amber-50/30",
                )}
              >
                <span className={cn("mt-0.5 h-9 w-9 shrink-0 rounded-lg p-2", meta.tone)}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => openNotification(notification)}
                      className="text-left"
                    >
                      <p className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                        {notification.title}
                        {!notification.isRead ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                        {notification.message}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {timeAgo(notification.createdAt)}
                      </p>
                    </button>
                    {!notification.isRead ? (
                      <button
                        type="button"
                        onClick={() => markOne(notification)}
                        className="shrink-0 text-[10px] font-medium text-sky-600 hover:underline"
                      >
                        Mark read
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
