import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";

export const SETTING_DEFAULTS = {
  "orders.onlineReservationMinutes": 60,
  "orders.codConfirmationHours": 24,
  "orders.exchangeWindowDays": 3,
  "store.name": "AARAM",
  "store.contactPhone": "+9779800000000",
  "store.contactEmail": "hello@example.com",
  "store.supportAddress": "Kathmandu, Nepal",
  "store.freeDeliveryThresholdPaisa": 0,
  "audit.retentionDays": 365
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

/**
 * Rejects unknown keys, wrong types and out-of-range numbers. Without this,
 * PATCH /admin/settings would happily persist values no code can interpret.
 */
export function validateSettingPatch(input: Record<string, unknown>): void {
  const bounds: Record<string, { min: number; max: number }> = {
    "orders.onlineReservationMinutes": { min: 1, max: 1440 },
    "orders.codConfirmationHours": { min: 1, max: 168 },
    "orders.exchangeWindowDays": { min: 1, max: 30 },
    "store.freeDeliveryThresholdPaisa": { min: 0, max: 1_000_000_00 },
    "audit.retentionDays": { min: 30, max: 3650 }
  };

  for (const [key, value] of Object.entries(input)) {
    if (!(key in SETTING_DEFAULTS)) {
      throw errors.badRequest(`Unknown setting: ${key}`);
    }
    const expected = typeof SETTING_DEFAULTS[key as SettingKey];
    if (typeof value !== expected) {
      throw errors.badRequest(`Setting ${key} must be a ${expected}`);
    }
    if (expected === "number") {
      const number = value as number;
      if (!Number.isInteger(number)) {
        throw errors.badRequest(`Setting ${key} must be a whole number`);
      }
      const bound = bounds[key];
      if (bound && (number < bound.min || number > bound.max)) {
        throw errors.badRequest(`Setting ${key} must be between ${bound.min} and ${bound.max}`);
      }
    }
    if (expected === "string") {
      const text = (value as string).trim();
      if (text.length === 0 || text.length > 200) {
        throw errors.badRequest(`Setting ${key} must be between 1 and 200 characters`);
      }
    }
  }
}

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
