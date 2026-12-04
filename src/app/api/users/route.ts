import { Prisma, Role } from "@prisma/client";

import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonOk, parseBody } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { userCreateSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireApiRole([Role.ADMIN]);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();

  const where: Prisma.UserWhereInput = {};
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
      driverProfile: {
        select: { id: true, licenseNumber: true, status: true },
      },
    },
  });

  return jsonOk({ items: users });
}

export async function POST(request: Request) {
  const auth = await requireApiRole([Role.ADMIN]);
  if (auth.error) return auth.error;

  try {
    const payload = await parseBody(request, userCreateSchema);

    const user = await prisma.user.create({
      data: {
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        role: payload.role,
        passwordHash: await hashPassword(payload.password),
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    return jsonOk(user, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
