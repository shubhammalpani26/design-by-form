// Run: deno test --no-check --unstable-sloppy-imports tests/originalsRecovery_test.ts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { previewRecovery } from "../src/lib/originalsPreviewRecovery.ts";
import { checkoutErrors } from "../src/lib/originalsCheckoutValidation.ts";

Deno.test("guest limit after a working preview never forces a redirect", () => {
  const recovery = previewRecovery("Sign in to keep creating previews", true);
  assertEquals(recovery.redirect, false);
  assertEquals(recovery.reason, "signin_required");
  assertEquals(recovery.limit, true);
  assertEquals(recovery.keptPreviewMessage.includes("free preview allowance"), true);
  assertEquals(recovery.keptPreviewMessage.includes("still selected"), true);
});
Deno.test("account limit during a tweak explains the limit instead of suggesting another change", () => {
  const recovery = previewRecovery("You've used your free previews for today. Order a piece to keep going, or come back tomorrow.", true);
  assertEquals(recovery.limit, true);
  assertEquals(recovery.keptPreviewMessage, "You've reached your free preview allowance. Your last preview is still selected — buy it below, or sign in to make more changes.");
});
Deno.test("first-time guest limits still require sign-in", () => {
  assertEquals(previewRecovery("Sign in to keep creating previews", false).redirect, true);
});
Deno.test("studio capacity is not counted as a shopper preview rejection", () => {
  const recovery = previewRecovery("We're at capacity for a moment — try again shortly.", true);
  assertEquals(recovery.rejected, false);
  assertEquals(recovery.limit, false);
  assertEquals(recovery.keptPreviewMessage, "That change couldn't be made. Your last preview is still selected — you can buy it below or try another change.");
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