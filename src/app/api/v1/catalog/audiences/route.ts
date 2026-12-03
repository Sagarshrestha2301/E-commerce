import { handle, ok } from "@/lib/api";
import { listAudiences } from "@/server/services/catalog";

export async function GET() {
  return handle(async () => ok(await listAudiences()));
}
