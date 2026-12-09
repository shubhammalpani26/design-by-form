import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { checkoutPhoneIsValid, checkoutPhoneInternational } from "./checkoutPhone.ts";

Deno.test("US checkout requires a phone number", () => {
  assertEquals(checkoutPhoneIsValid(""), false);
});
Deno.test("checkout still rejects an incomplete supplied phone", () => {
  assertEquals(checkoutPhoneIsValid("+1 (315)"), false);
});
Deno.test("checkout accepts a complete US phone", () => {
  assertEquals(checkoutPhoneIsValid("+1 (315) 555-0134"), true);
  assertEquals(checkoutPhoneInternational("+1 (315) 555-0134"), "+13155550134");
});
Deno.test("local US number reaches Razorpay with +1", () => {
  assertEquals(checkoutPhoneInternational("2025550147"), "+12025550147");
  assertEquals(checkoutPhoneInternational("1 (202) 555-0147"), "+12025550147");
});
Deno.test("explicit international country codes are preserved", () => {
  assertEquals(checkoutPhoneInternational("+44 20 7946 0958"), "+442079460958");
});
Deno.test("incomplete US prefix and malformed numbers are refused", () => {
  assertEquals(checkoutPhoneInternational("+1"), null);
  assertEquals(checkoutPhoneInternational("++12025550147"), null);
  assertEquals(checkoutPhoneInternational("120255501479"), null);
});