import { handle, ok } from "@/lib/api";
import { listCategories } from "@/server/services/catalog";

export async function GET() {
  return handle(async () => ok(await listCategories()));
}
