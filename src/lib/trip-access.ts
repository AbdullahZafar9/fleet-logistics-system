import type { SessionUser } from "@/lib/jwt";
import { prisma } from "@/lib/db";

export async function findTripForUser(tripId: string, session: SessionUser) {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      driver: { select: { userId: true, licenseNumber: true } },
    },
  });

  if (!trip) return { error: "not_found" as const };
  if (session.role === "DRIVER" && trip.driver.userId !== session.id) {
    return { error: "forbidden" as const };
  }

  return { trip };
}
