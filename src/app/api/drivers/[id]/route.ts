import { Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { driverUpdateSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER, Role.DRIVER]);
  if (auth.error) return auth.error;

  const { id } = await params;
  const driver = await prisma.driverProfile.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      trips: {
        orderBy: { scheduledStart: "desc" },
        take: 10,
        include: { vehicle: { select: { plateNumber: true } } },
      },
    },
  });

  if (!driver) return jsonError("Driver not found.", 404);

  if (auth.session.role === Role.DRIVER && driver.userId !== auth.session.id) {
    return jsonError("Forbidden", 403);
  }

  return jsonOk(driver);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const payload = await parseBody(request, driverUpdateSchema);

    const driver = await transaction(async (tx) => {
      const profile = await tx.driverProfile.update({
        where: { id },
        data: {
          licenseNumber: payload.licenseNumber,
          licenseExpiry: payload.licenseExpiry,
          phone: payload.phone,
          address: payload.address,
          emergencyContact: payload.emergencyContact,
          status: payload.status,
        },
      });

      if (payload.name || payload.email || payload.phone) {
        await tx.user.update({
          where: { id: profile.userId },
          data: {
            name: payload.name,
            email: payload.email,
            phone: payload.phone,
          },
        });
      }

      return profile;
    });

    return jsonOk(driver);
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

  try {
    const activeTrips = await prisma.trip.count({
      where: { driverId: id, status: { in: ["SCHEDULED", "IN_PROGRESS"] } },
    });

    if (activeTrips > 0) {
      return jsonError("This driver has scheduled or active trips. Reassign them first.", 409);
    }

    const driver = await prisma.driverProfile.update({
      where: { id },
      data: { status: "INACTIVE", user: { update: { isActive: false } } },
    });

    return jsonOk(driver);
  } catch (error) {
    return handleApiError(error);
  }
}
