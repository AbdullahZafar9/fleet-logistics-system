import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "fleetflow_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export type SessionRole = "ADMIN" | "DISPATCHER" | "DRIVER";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: SessionRole;
};

const ROLES: SessionRole[] = ["ADMIN", "DISPATCHER", "DRIVER"];

function getSecret() {
  const secret =
    process.env.JWT_SECRET ??
    (process.env.NODE_ENV !== "production"
      ? "fleetflow-development-secret-change-before-deploying-32chars"
      : "");

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long.");
  }

  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser) {
  return new SignJWT({
    name: user.name,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (
      !payload.sub ||
      typeof payload.name !== "string" ||
      typeof payload.email !== "string" ||
      !ROLES.includes(payload.role as SessionRole)
    ) {
      return null;
    }

    return {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role as SessionRole,
    };
  } catch {
    return null;
  }
}
