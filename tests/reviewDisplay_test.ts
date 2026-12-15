import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { COMPLIMENTARY_NOTE, reviewDisclosure, showsOnProductPage } from "../src/lib/reviewDisplay.ts";

Deno.test("product page shows approved 5- and 4-star reviews only", () => {
  assertEquals(showsOnProductPage({ status: "approved", rating: 5 }), true);
  assertEquals(showsOnProductPage({ status: "approved", rating: 4 }), true);
  assertEquals(showsOnProductPage({ status: "approved", rating: 3 }), false);
  assertEquals(showsOnProductPage({ status: "pending", rating: 5 }), false);
});

Deno.test("a free piece is disclosed, a normal review is not", () => {
  assertEquals(reviewDisclosure({ complimentary: true }), "Received a complimentary piece");
  assertEquals(COMPLIMENTARY_NOTE, "Received a complimentary piece");
  assertEquals(reviewDisclosure({ complimentary: false }), null);
});
