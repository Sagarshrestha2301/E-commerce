import { errors } from "@/lib/errors";

/** Normalize a Nepali mobile number to E.164 (+9779XXXXXXXX). */
export function normalizePhone(input: string): string {
  const cleaned = input.replace(/[\s\-()]/g, "");
  let digits = cleaned;
  if (digits.startsWith("+977")) digits = digits.slice(4);
  else if (digits.startsWith("00977")) digits = digits.slice(5);
  else if (digits.startsWith("977")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^9\d{9}$/.test(digits)) {
    throw errors.badRequest("Enter a valid Nepali mobile number (98XXXXXXXX)");
  }
  return `+977${digits}`;
}

export function displayPhone(phone: string): string {
  if (phone.startsWith("+977")) return phone.slice(4);
  return phone;
}
