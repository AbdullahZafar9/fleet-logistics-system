import { BellRing } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/shared/page-header";
import { NotificationsClient } from "./notifications-client";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const unread = notifications.filter((notification) => !notification.isRead).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={`${unread} unread update${unread === 1 ? "" : "s"} across trips, maintenance and dispatch.`}
      />
      <NotificationsClient notifications={notifications} />

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-[11px] text-slate-500">
        <BellRing className="h-4 w-4 text-amber-500" />
        Notifications are generated automatically when trips are assigned or their status changes,
        and when maintenance completes.
      </div>
    </div>
  );
}
