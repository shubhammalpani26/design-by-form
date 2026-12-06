import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseAuPhotoVerdict, parseAuPortraitQc } from "./auPortrait.ts";

Deno.test("AU photo screen requires a person and pet and rejects explicit content", () => {
  assertEquals(parseAuPhotoVerdict('{"has_pet":true,"has_person":true,"explicit":false}'), { hasPet: true, hasPerson: true, explicit: false });
  assertEquals(parseAuPhotoVerdict('{"has_pet":false,"has_person":true,"explicit":false}')?.hasPet, false);
  assertEquals(parseAuPhotoVerdict('{"has_pet":true,"has_person":false,"explicit":false}')?.hasPerson, false);
  assertEquals(parseAuPhotoVerdict('{"has_pet":true,"has_person":true,"explicit":true}')?.explicit, true);
  assertEquals(parseAuPhotoVerdict("not json"), null);
});

Deno.test("AU portrait QC rejects non-photoreal or multi-version outputs", () => {
  assertEquals(parseAuPortraitQc('{"photoreal":false}'), { ok: false, reason: "not-photoreal" });
  assertEquals(parseAuPortraitQc('{"multiple_versions":true}'), { ok: false, reason: "multiple-versions" });
  assertEquals(parseAuPortraitQc('{"collage":true}'), { ok: false, reason: "multiple-versions" });
  assertEquals(parseAuPortraitQc('{"obvious_anatomy_error":true}'), { ok: false, reason: "anatomy" });
  assertEquals(parseAuPortraitQc('{"photoreal":true,"has_pet":true,"has_person":true}').ok, true);
  assertEquals(parseAuPortraitQc("").ok, true);
});
