import { handle, ok } from "@/lib/api";
import { errors } from "@/lib/errors";
import { expireDueReservations } from "@/server/services/orders";
import { purgeExpiredAuditLogs } from "@/server/services/admin";
import { getSetting } from "@/lib/settings";
import { prisma } from "@/lib/prisma";

/**
 * Scheduled worker entry point. Configure a scheduler (cron, platform job,
 * or GitHub Actions) to call this with the JOB_RUNNER_SECRET bearer token.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const secret = process.env.JOB_RUNNER_SECRET;
    if (!secret) throw errors.forbidden("The job runner is not configured");
    if (req.headers.get("authorization") !== `Bearer ${secret}`) {
      throw errors.unauthorized("Invalid job runner credentials");
    }
    const result = await expireDueReservations();
    await prisma.backgroundJob.create({
      data: {
        jobType: "expire-reservations",
        payload: result as never,
        status: "succeeded",
        attempts: 1,
        completedAt: new Date()
      }
    });

    const retentionDays = Number(await getSetting("audit.retentionDays", 365));
    const retention = await purgeExpiredAuditLogs(retentionDays);
    await prisma.backgroundJob.create({
      data: {
        jobType: "audit-retention",
        payload: retention as never,
        status: "succeeded",
        attempts: 1,
        completedAt: new Date()
      }
    });

    return ok({ reservations: result, auditRetention: retention });
  });
}
