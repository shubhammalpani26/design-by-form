import { assertEquals } from "https://deno.land/std@0.224.0/assert/assert_equals.ts";
import { guestPreviewsRemaining, isExistingGuestRevision } from "./previewRevision.ts";

const parent = {
  sku_slug: "pet-portrait-sculpture",
  ip_hash: "guest-network",
  user_id: null,
  preview_image_url: "https://example.com/preview.png",
};

Deno.test("a guest can revise their own completed preview on the same product", () => {
  assertEquals(isExistingGuestRevision(parent, "pet-portrait-sculpture", "guest-network"), true);
});

Deno.test("a different network cannot use a preview id to skip the guest limit", () => {
  assertEquals(isExistingGuestRevision(parent, "pet-portrait-sculpture", "other-network"), false);
});

Deno.test("an account-owned or unfinished preview is not a guest revision", () => {
  assertEquals(isExistingGuestRevision({ ...parent, user_id: "account" }, "pet-portrait-sculpture", "guest-network"), false);
  assertEquals(isExistingGuestRevision({ ...parent, preview_image_url: null }, "pet-portrait-sculpture", "guest-network"), false);
});

Deno.test("a revision does not consume another initial-preview slot", () => {
  assertEquals(guestPreviewsRemaining(2, true), 0);
  assertEquals(guestPreviewsRemaining(1, true), 1);
  assertEquals(guestPreviewsRemaining(1, false), 0);
});
