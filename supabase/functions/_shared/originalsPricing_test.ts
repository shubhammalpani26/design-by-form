import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { holidayOffUsd, lineTotalUsd, retailFor, secondCopyUsd } from "./originalsPricing.ts";

const AFTER_XMAS = Date.parse("2026-12-15T08:00:00Z");
const DURING_XMAS = Date.parse("2026-12-14T23:00:00-08:00");

// Owner decision 2026-10-25: pet sculptures sell at $59 / $89 / $139 whatever the factory quote says.
Deno.test("pet Petite stays $59 even when the factory quote is high", () => {
  assertEquals(retailFor("pet-silhouette-keepsake", "petite", 25.7, AFTER_XMAS), 59);
});

Deno.test("pet Standard stays $89 even when the factory quote is high", () => {
  assertEquals(retailFor("pet-silhouette-keepsake", "standard", 37, AFTER_XMAS), 89);
});

Deno.test("pet Statement stays $139 even when the factory quote is high", () => {
  assertEquals(retailFor("pet-silhouette-keepsake", "statement", 52.8, AFTER_XMAS), 139);
});

// Owner decision 2026-11-22: second identical copy is 35% off — $39 / $58 / $90.
Deno.test("second copy of a Petite costs $39", () => {
  assertEquals(secondCopyUsd(59), 39);
});

Deno.test("second copy of a Standard costs $58", () => {
  assertEquals(secondCopyUsd(89), 58);
});

Deno.test("second copy of a Statement costs $90", () => {
  assertEquals(secondCopyUsd(139), 90);
});

// Owner decision 2026-12-04: $10 off pet pieces until the end of Dec 14 (US Pacific), then back to list.
Deno.test("Christmas offer: Petite is $49 on Dec 14 evening Pacific", () => {
  assertEquals(retailFor("pet-portrait-sculpture", "petite", 25.7, DURING_XMAS), 49);
});

Deno.test("Christmas offer: Standard $79 and Statement $129 during the offer", () => {
  assertEquals(retailFor("pet-silhouette-keepsake", "standard", 37, DURING_XMAS), 79);
  assertEquals(retailFor("pet-silhouette-keepsake", "statement", 52.8, DURING_XMAS), 129);
});

Deno.test("Christmas offer ends at midnight Pacific after Dec 14", () => {
  assertEquals(holidayOffUsd("pet-silhouette-keepsake", AFTER_XMAS), 0);
  assertEquals(retailFor("pet-silhouette-keepsake", "petite", 25.7, AFTER_XMAS), 59);
});

Deno.test("Christmas offer does not touch baby or wedding pieces", () => {
  assertEquals(holidayOffUsd("nursery-name-date", DURING_XMAS), 0);
});

Deno.test("during the offer a Petite pair is $49 + $39 regular second copy", () => {
  assertEquals(
    lineTotalUsd({ skuSlug: "pet-silhouette-keepsake", unitUsd: 49, quantity: 2, secondCopy: true }, DURING_XMAS),
    88,
  );
});
