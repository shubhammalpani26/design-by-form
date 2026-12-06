import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { auDispatchEstimate, auPhoneInternational, priceAuOrder, validAuPhone, validAuPhoneWhenProvided, validAuPostcode } from "./auKeepsake.ts";

Deno.test("AU price book charges print, mug and sculpture in AUD cents", () => {
  const priced = priceAuOrder({ printQuantity: 1, mugQuantity: 1, sculptureAdded: true });
  assertEquals(priced.printCents, 8900);
  assertEquals(priced.mugCents, 3495);
  assertEquals(priced.sculptureCents, 13900);
  assertEquals(priced.totalCents, 26295);
  assertEquals(priced.totalAud, 262.95);
  assertEquals(priced.currency, "AUD");
});

Deno.test("AU quantities multiply the fixed print and mug prices", () => {
  assertEquals(priceAuOrder({ printQuantity: 2, mugQuantity: 3, sculptureAdded: false }).totalAud, 282.85);
  assertEquals(priceAuOrder({ printQuantity: 0, mugQuantity: 1, sculptureAdded: false }).totalAud, 34.95);
  assertEquals(priceAuOrder({ printQuantity: 1, mugQuantity: 0, sculptureAdded: true }).totalAud, 228);
});

Deno.test("AU checkout requires a keepsake and bounds quantities", () => {
  assertThrows(() => priceAuOrder({ printQuantity: 0, mugQuantity: 0, sculptureAdded: true }));
  assertThrows(() => priceAuOrder({ printQuantity: 11, mugQuantity: 0, sculptureAdded: false }));
  assertThrows(() => priceAuOrder({ printQuantity: 1.5, mugQuantity: 0, sculptureAdded: false }));
});

Deno.test("dispatch estimate counts seven Sydney working days after approval", () => {
  // Monday 7 December 2026, midnight Sydney = Sunday 6 December 13:00 UTC.
  assertEquals(auDispatchEstimate(new Date("2026-12-06T13:00:00Z")), "2026-12-16");
  // Friday approval skips the weekend: 7 working days lands Tuesday 15 December.
  assertEquals(auDispatchEstimate(new Date("2026-12-03T13:00:00Z")), "2026-12-15");
  // Saturday approval starts with Monday as day one, landing Tuesday 15 December.
  assertEquals(auDispatchEstimate(new Date("2026-12-04T13:00:00Z")), "2026-12-15");
});

Deno.test("Australian checkout accepts AU phone and four-digit postcode formats", () => {
  assertEquals(validAuPhone("0412 345 678"), true);
  assertEquals(auPhoneInternational("0412 345 678"), "+61412345678");
  assertEquals(auPhoneInternational("+61 412 345 678"), "+61412345678");
  assertEquals(validAuPhone("+61 412 345 678"), true);
  assertEquals(validAuPhone("02 9374 4000"), true);
  assertEquals(validAuPhone("+1 315 555 0134"), false);
  assertEquals(validAuPhone(""), false);
  assertEquals(validAuPhoneWhenProvided(""), true);
  assertEquals(validAuPhoneWhenProvided("0412 345 678"), true);
  assertEquals(validAuPhoneWhenProvided("+1 315 555 0134"), false);
  assertEquals(validAuPostcode("2000"), true);
  assertEquals(validAuPostcode("200"), false);
});
