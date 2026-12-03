import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { sha256 } from "@/lib/ids";

function fingerprint(payload: unknown): string {
  return sha256(JSON.stringify(payload));
}

/**
 * Execute a command once per idempotency key. Repeating the same key with
 * the same payload returns the stored response; a changed payload is a
 * conflict. This is intentionally compare-and-set based on the unique
 * (scope, key) database constraint.
 */
export async function withIdempotency<T extends { status: number; body: unknown }>(input: {
  scope: string;
  key: string;
  payload: unknown;
  run: () => Promise<T>;
}): Promise<T> {
  const requestHash = fingerprint(input.payload);

  const existing = await prisma.idempotencyRecord.findUnique({
    where: { scope_idempotencyKey: { scope: input.scope, idempotencyKey: input.key } }
  });
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw errors.conflict("This idempotency key was used for a different request");
    }
    return {
      status: existing.responseStatus ?? 200,
      body: existing.responseBody as T["body"]
    } as T;
  }

  const result = await input.run();
  try {
    await prisma.idempotencyRecord.create({
      data: {
        scope: input.scope,
        idempotencyKey: input.key,
        requestHash,
        responseStatus: result.status,
        responseBody: result.body as never,
        expiresAt: new Date(Date.now() + 30 * 86_400_000)
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await prisma.idempotencyRecord.findUnique({
        where: { scope_idempotencyKey: { scope: input.scope, idempotencyKey: input.key } }
      });
      if (raced?.requestHash === requestHash) {
        return { status: raced.responseStatus ?? 200, body: raced.responseBody as T["body"] } as T;
      }
      throw errors.conflict("This idempotency key was used for a different request");
    }
    throw error;
  }
  return result;
}
