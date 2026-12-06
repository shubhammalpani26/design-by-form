import { assertEquals } from "jsr:@std/assert";
import { auPreviewReminderDueAt, auSavedPreviewExpired } from "./auSavedPreview.ts";

Deno.test("AU saved-design links expire exactly 48 hours after saving", () => {
  const saved = new Date("2026-12-06T12:00:00Z");
  assertEquals(auSavedPreviewExpired(saved, new Date("2026-12-08T11:59:59Z")), false);
  assertEquals(auSavedPreviewExpired(saved, new Date("2026-12-08T12:00:00Z")), true);
});

Deno.test("AU reminder is due after 24 hours, while the 48-hour link still works", () => {
  const saved = new Date("2026-12-06T12:00:00Z");
  const reminder = auPreviewReminderDueAt(saved);
  assertEquals(reminder.toISOString(), "2026-12-07T12:00:00.000Z");
  assertEquals(auSavedPreviewExpired(saved, reminder), false);
});
