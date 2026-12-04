/** A phone is optional for every checkout; validate it only when supplied. */
export function checkoutPhoneIsValid(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 0 || digits.length >= 10;
}