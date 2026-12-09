// Run: deno test --no-check --unstable-sloppy-imports tests/originalsRecovery_test.ts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { previewRecovery } from "../src/lib/originalsPreviewRecovery.ts";
import { checkoutErrors } from "../src/lib/originalsCheckoutValidation.ts";

Deno.test("guest limit after a working preview never forces a redirect", () => {
  assertEquals(previewRecovery("Sign in to keep creating previews", true).redirect, false);
  assertEquals(previewRecovery("Sign in to keep creating previews", true).reason, "signin_required");
});
Deno.test("first-time guest limits still require sign-in", () => {
  assertEquals(previewRecovery("Sign in to keep creating previews", false).redirect, true);
});
Deno.test("studio capacity is not counted as a shopper preview rejection", () => {
  assertEquals(previewRecovery("We're at capacity for a moment — try again shortly.", true).rejected, false);
});
const details = { name: "Test Buyer", email: "qa@example.com", phone: "2025550147", line1: "123 West 23rd Street", line2: "", city: "New York", state: "NY", postalCode: "10001" };
Deno.test("US checkout accepts complete delivery details", () => {
  assertEquals(checkoutErrors(details), {});
});
Deno.test("US checkout blocks a blank delivery phone", () => {
  assertEquals(checkoutErrors({ ...details, phone: "" }).phone, "Add your phone number for delivery updates.");
});
Deno.test("missing ZIP lookup results require accessible city and state fields", () => {
  assertEquals(checkoutErrors({ ...details, city: "", state: "" }), { city: "Add your city.", state: "Choose your state." });
});
Deno.test("invalid email is caught before creating an order", () => {
  assertEquals(checkoutErrors({ ...details, email: "invalid" }).email, "Enter a valid email address.");
});