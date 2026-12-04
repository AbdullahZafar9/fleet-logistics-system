import { requireApiRole } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { id } = await params;

  const notification = await prisma.notification.findUnique({ where: { id } });
  if (!notification) return jsonError("Notification not found.", 404);
  if (notification.userId !== auth.session.id) return jsonError("Forbidden", 403);

  const updated = await prisma.notification.update({
    where: { id },
    data: { isRead: true },
  });

  return jsonOk(updated);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { id } = await params;
  const notification = await prisma.notification.findUnique({ where: { id } });
  if (!notification) return jsonError("Notification not found.", 404);
  if (notification.userId !== auth.session.id) return jsonError("Forbidden", 403);

  await prisma.notification.delete({ where: { id } });
  return jsonOk({ success: true });
}
