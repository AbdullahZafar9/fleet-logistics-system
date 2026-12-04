import { requireApiRole } from "@/lib/auth";
import { jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function GET() {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: auth.session.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.notification.count({
      where: { userId: auth.session.id, isRead: false },
    }),
  ]);

  return jsonOk({ items, unreadCount });
}

export async function DELETE() {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  await prisma.notification.deleteMany({
    where: { userId: auth.session.id, isRead: true },
  });

  return jsonOk({ success: true });
}

export async function PATCH() {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  await prisma.notification.updateMany({
    where: { userId: auth.session.id, isRead: false },
    data: { isRead: true },
  });

  return jsonOk({ success: true });
}
