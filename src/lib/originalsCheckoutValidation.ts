import { checkoutPhoneIsValid } from "../../supabase/functions/_shared/checkoutPhone";

export interface CheckoutDetails {
  name: string; email: string; phone: string; line1: string; line2: string;
  city: string; state: string; postalCode: string;
}
export function checkoutErrors(v: CheckoutDetails): Partial<Record<keyof CheckoutDetails, string>> {
  const errors: Partial<Record<keyof CheckoutDetails, string>> = {};
  if (!v.name.trim()) errors.name = "Add your full name.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) errors.email = "Enter a valid email address.";
  if (!v.line1.trim()) errors.line1 = "Add your street address.";
  if (!v.city.trim()) errors.city = "Add your city.";
  if (!v.state.trim()) errors.state = "Choose your state.";
  if (!/^\d{5}(-\d{4})?$/.test(v.postalCode.trim())) errors.postalCode = "Enter a 5-digit ZIP code.";
  if (!checkoutPhoneIsValid(v.phone)) errors.phone = "Enter a complete phone number, or leave it blank.";
  return errors;
}