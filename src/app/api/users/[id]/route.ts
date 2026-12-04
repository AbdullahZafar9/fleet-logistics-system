import { Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { userUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole([Role.ADMIN]);
  if (auth.error) return auth.error;

  const { id } = await params;

  try {
    const payload = await parseBody(request, userUpdateSchema);

    if (id === auth.session.id && (payload.isActive === false || payload.role)) {
      return jsonError("You cannot deactivate or change the role of your own account.", 409);
    }

    if (payload.role === Role.DRIVER) {
      return jsonError(
        "Promote users to drivers from the Drivers module so a driver profile is created.",
        409,
      );
    }

    const user = await prisma.user.update({
      where: { id },
      data: {
        name: payload.name,
        phone: payload.phone,
        role: payload.role,
        isActive: payload.isActive,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
      },
    });

    if (payload.isActive === false) {
      await prisma.driverProfile.updateMany({
        where: { userId: id },
        data: { status: "INACTIVE" },
      });
    }

    return jsonOk(user);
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

  if (id === auth.session.id) {
    return jsonError("You cannot deactivate your own account.", 409);
  }

  const user = await prisma.user.update({
    where: { id },
    data: { isActive: false },
    select: { id: true, isActive: true },
  });

  await prisma.driverProfile.updateMany({
    where: { userId: id },
    data: { status: "INACTIVE" },
  });

  return jsonOk(user);
}
