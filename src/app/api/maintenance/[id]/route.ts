import { Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { maintenanceUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const payload = await parseBody(request, maintenanceUpdateSchema);
    const existing = await prisma.maintenance.findUnique({
      where: { id },
      include: { vehicle: { select: { status: true } } },
    });

    if (!existing) return jsonError("Maintenance record not found.", 404);

    const now = new Date();
    const nextStatus = payload.status ?? existing.status;

    const item = await transaction(async (tx) => {
      const updated = await tx.maintenance.update({
        where: { id },
        data: {
          type: payload.type,
          description: payload.description,
          scheduledDate: payload.scheduledDate ? new Date(payload.scheduledDate) : undefined,
          completedDate:
            payload.completedDate !== undefined
              ? payload.completedDate
              : nextStatus === "COMPLETED" && !existing.completedDate
                ? now
                : undefined,
          cost: payload.cost,
          vendor: payload.vendor,
          odometerKm: payload.odometerKm,
          status: payload.status,
          notes: payload.notes,
        },
      });

      if (nextStatus === "COMPLETED") {
        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: {
            lastServiceAt: updated.completedDate ?? now,
            status: existing.vehicle.status === "OUT_OF_SERVICE" ? "OUT_OF_SERVICE" : "AVAILABLE",
          },
        });

        if (existing.vehicle.status === "MAINTENANCE") {
          await tx.notification.createMany({
            data: (
              await tx.user.findMany({
                where: { role: { in: [Role.ADMIN, Role.DISPATCHER] }, isActive: true },
                select: { id: true },
              })
            ).map((user) => ({
              userId: user.id,
              type: "GENERAL" as const,
              title: "Maintenance completed",
              message: `${existing.description} has been marked complete and the vehicle is available.`,
              link: "/maintenance",
            })),
          });
        }
      }

      if (nextStatus === "IN_PROGRESS" && existing.vehicle.status !== "OUT_OF_SERVICE") {
        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: { status: "MAINTENANCE" },
        });
      }

      if (nextStatus === "CANCELLED" && existing.vehicle.status === "MAINTENANCE") {
        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: { status: "AVAILABLE" },
        });
      }

      return updated;
    });

    return jsonOk(item);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN]);
  if (auth.error) return auth.error;

  const { id } = await params;
  await prisma.maintenance.delete({ where: { id } });
  return jsonOk({ success: true });
}
