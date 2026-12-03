import type { Metadata } from "next";
import { ShopScreen } from "@/components/store/ShopScreen";

export const metadata: Metadata = { title: "Shop all clothing" };
export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <ShopScreen searchParams={await searchParams} />;
}
