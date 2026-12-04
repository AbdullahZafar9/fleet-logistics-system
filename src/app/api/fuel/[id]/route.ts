import { Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/db";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { id } = await params;
  const log = await prisma.fuelLog.findUnique({ where: { id } });

  if (!log) return jsonError("Fuel log not found.", 404);

  if (auth.session.role === Role.DRIVER && log.createdById !== auth.session.id) {
    return jsonError("You can only delete your own fuel logs.", 403);
  }

  await prisma.fuelLog.delete({ where: { id } });
  return jsonOk({ success: true });
}
