import { handle, ok } from "@/lib/api";
import { listFilters } from "@/server/services/catalog";

export async function GET() {
  return handle(async () => ok(await listFilters()));
}
