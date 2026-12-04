import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { checkoutPhoneIsValid } from "./checkoutPhone.ts";

Deno.test("paid checkout accepts an omitted phone number", () => {
  assertEquals(checkoutPhoneIsValid(""), true);
});
Deno.test("checkout still rejects an incomplete supplied phone", () => {
  assertEquals(checkoutPhoneIsValid("+1 (315)"), false);
});
Deno.test("checkout accepts a complete US phone", () => {
  assertEquals(checkoutPhoneIsValid("+1 (315) 555-0134"), true);
});