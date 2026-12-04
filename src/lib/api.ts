import { Prisma } from "@prisma/client";
import { ZodError, type ZodType } from "zod";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return Response.json({ data }, init);
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return Response.json({ error: message, details }, { status });
}

export async function parseBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const body = await request.json();
  return schema.parse(body);
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("Validation failed. Please check the highlighted fields.", 422, error.issues);
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.join(", ")
        : "a unique field";
      return jsonError(`A record with this ${target} already exists.`, 409);
    }

    if (error.code === "P2025") {
      return jsonError("The requested record was not found.", 404);
    }

    if (error.code === "P2003") {
      return jsonError("A related record could not be found. Check your selections.", 400);
    }
  }

  console.error(error);
  return jsonError("Something went wrong. Please try again.", 500);
}
