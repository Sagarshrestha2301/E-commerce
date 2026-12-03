import { prisma } from "@/lib/prisma";

export const SETTING_DEFAULTS = {
  "orders.onlineReservationMinutes": 60,
  "orders.codConfirmationHours": 24,
  "orders.exchangeWindowDays": 3,
  "store.name": "AARAM",
  "store.contactPhone": "+9779800000000",
  "store.contactEmail": "hello@example.com",
  "store.supportAddress": "Kathmandu, Nepal",
  "store.freeDeliveryThresholdPaisa": 0
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

export async function getSetting<T = unknown>(
  key: SettingKey | string,
  fallback?: T
): Promise<T> {
  const row = await prisma.storeSetting.findUnique({ where: { key } });
  if (!row) {
    return (SETTING_DEFAULTS[key as SettingKey] as T) ?? (fallback as T);
  }
  return row.value as T;
}

export async function getSettings(): Promise<Record<string, unknown>> {
  const rows = await prisma.storeSetting.findMany();
  const values: Record<string, unknown> = { ...SETTING_DEFAULTS };
  for (const row of rows) values[row.key] = row.value;
  return values;
}

export async function setSetting(
  key: string,
  value: unknown,
  actorId?: bigint | null
): Promise<void> {
  await prisma.storeSetting.upsert({
    where: { key },
    create: {
      key,
      value: value as never,
      updatedBy: actorId ?? null
    },
    update: {
      value: value as never,
      updatedBy: actorId ?? null
    }
  });
}
