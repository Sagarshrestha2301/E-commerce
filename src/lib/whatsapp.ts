/** Build a wa.me link from a stored phone number such as +9779800000000. */
export function whatsappHref(phone: string, message?: string): string {
  const number = phone.replace(/\D/g, "");
  const base = `https://wa.me/${number}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
