import { prisma } from "@/lib/prisma";

type AuditInput = {
  actorUserId?: bigint | null;
  action: string;
  entityType: string;
  entityId: string | bigint;
  before?: unknown;
  after?: unknown;
  requestId?: string | null;
};

export async function recordAudit(input: AuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: String(input.entityId),
      beforeData: (input.before ?? undefined) as never,
      afterData: (input.after ?? undefined) as never,
      requestId: input.requestId ?? null
    }
  });
}
