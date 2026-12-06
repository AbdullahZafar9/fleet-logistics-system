import { Prisma, Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma, transaction } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { driverCreateSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();
  const status = searchParams.get("status");

  const where: Prisma.DriverProfileWhereInput = {};

  if (search) {
    where.OR = [
      { licenseNumber: { contains: search, mode: "insensitive" } },
      { user: { name: { contains: search, mode: "insensitive" } } },
      { user: { email: { contains: search, mode: "insensitive" } } },
    ];
  }
  if (status && status !== "ALL") where.status = status as Prisma.DriverProfileWhereInput["status"];

  const drivers = await prisma.driverProfile.findMany({
    where,
    orderBy: { createdAt: "asc" },
    include: {
      user: {
        select: { id: true, name: true, email: true, phone: true, isActive: true, avatarUrl: true },
      },
      _count: { select: { trips: true } },
    },
  });

  return jsonOk({ items: drivers });
}

export async function POST(request: Request) {
  const auth = await requireApiRole([Role.ADMIN, Role.DISPATCHER]);
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, driverCreateSchema);

    const existing = await prisma.user.findUnique({ where: { email: payload.email } });
    if (existing) {
      return jsonError("An account with this email already exists.", 409);
    }

    const passwordHash = await hashPassword(payload.password ?? "Driver@123");

    const driver = await transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          passwordHash,
          role: Role.DRIVER,
        },
      });

      return tx.driverProfile.create({
        data: {
          userId: user.id,
          licenseNumber: payload.licenseNumber,
          licenseExpiry: payload.licenseExpiry,
          phone: payload.phone,
          address: payload.address,
          emergencyContact: payload.emergencyContact,
          status: payload.status,
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
    });

    return jsonOk(driver, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
