import { PrismaClient } from "@prisma/client";

const RETRYABLE_CODES = new Set(["P1001", "P1002", "P1017"]);
const RETRYABLE_MESSAGE =
  /Can't reach database server|Connection pool|SELF_SIGNED_CERT|ECONNRESET|ETIMEDOUT|Timed out/i;
const MAX_ATTEMPTS = 6;

function isRetryable(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  if (code && RETRYABLE_CODES.has(code)) return true;
  const message = error instanceof Error ? error.message : "";
  return RETRYABLE_MESSAGE.test(message);
}

/**
 * Supabase's pooler can reject a connection during short network/TLS stalls.
 * Retrying the query with a small backoff keeps pages and API calls stable
 * without masking real validation or constraint errors.
 */
async function withRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === MAX_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(250 * 2 ** (attempt - 1), 2_000)));
    }
  }

  throw lastError;
}

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  }).$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          return withRetry(() => query(args));
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Supabase round-trips can be slow on a proxied network. Interactive
 * transactions default to 5 s, which is tight for multi-step writes, so give
 * them a wider budget while keeping the same atomic behaviour.
 */
type TransactionClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export function transaction<T>(fn: (tx: TransactionClient) => Promise<T>) {
  return prisma.$transaction(fn, { timeout: 20_000, maxWait: 10_000 });
}
