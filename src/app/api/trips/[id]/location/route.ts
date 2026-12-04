import { requireApiRole } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, parseBody } from "@/lib/api";
import { prisma } from "@/lib/db";
import { findTripForUser } from "@/lib/trip-access";
import { tripLocationSchema } from "@/lib/validators";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiRole();
  if (auth.error) return auth.error;

  const { id } = await params;
  const access = await findTripForUser(id, auth.session);
  if (access.error === "not_found") return jsonError("Trip not found.", 404);
  if (access.error === "forbidden") return jsonError("Forbidden", 403);

  if (access.trip.status !== "IN_PROGRESS") {
    return jsonError("Location pings are only accepted for in-progress trips.", 409);
  }

  try {
    const payload = await parseBody(request, tripLocationSchema);

    const location = await prisma.$transaction(async (tx) => {
      const created = await tx.tripLocation.create({
        data: {
          tripId: id,
          lat: payload.lat,
          lng: payload.lng,
          speedKph: payload.speedKph,
        },
      });

      await tx.trip.update({
        where: { id },
        data: { currentLat: payload.lat, currentLng: payload.lng },
      });

      return created;
    });

    return jsonOk(location, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
