/** US Originals require a complete number; Razorpay receives E.164, never a bare local number. */
export function checkoutPhoneInternational(phone: string): string | null {
  const text = phone.trim();
  if (!text || /[^\d+\s().-]/.test(text)) return null;
  const compact = text.replace(/[\s().-]/g, "");
  const digits = phone.replace(/\D/g, "");
  if (compact.startsWith("+")) {
    if (!/^\+[1-9]\d{9,14}$/.test(compact)) return null;
    if (compact.startsWith("+1") && digits.length !== 11) return null;
    return compact;
  }
  if (!/^\d+$/.test(compact)) return null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

export function checkoutPhoneIsValid(phone: string): boolean {
  return checkoutPhoneInternational(phone) !== null;
}