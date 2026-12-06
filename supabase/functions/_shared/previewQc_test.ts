import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { looksLikeMultiPanel, parseQcVerdict } from "./previewQc.ts";

Deno.test("two side-by-side busts (wide image) are rejected", () => {
  assertEquals(looksLikeMultiPanel({ w: 1408, h: 768 }), true);
  assertEquals(looksLikeMultiPanel({ w: 1024, h: 1024 }), false);
  assertEquals(looksLikeMultiPanel({ w: 1216, h: 864 }), false);
});
Deno.test("reviewer verdicts", () => {
  assertEquals(parseQcVerdict('{"sculpture_count":2,"centred_on_base":true,"faces_base_front":true}').ok, false);
  assertEquals(parseQcVerdict('```json\n{"sculpture_count":1,"centred_on_base":false}```').ok, false);
  assertEquals(parseQcVerdict('{"sculpture_count":1,"centred_on_base":true,"faces_base_front":false}').ok, false);
  assertEquals(parseQcVerdict('{"sculpture_count":1,"centred_on_base":true,"faces_base_front":true}').ok, true);
  assertEquals(parseQcVerdict("sorry").ok, true);
});
