import { assertEquals } from "jsr:@std/assert@1";
import { canPublish, socialQueueHealth, type QueuePost } from "./socialQueueHealth.ts";

const now = new Date("2026-11-28T20:00:00Z");
const post = (day: string): QueuePost => ({ scheduled_at: `${day}T16:00:00Z`,
  status: "ready", image_url: "https://example.com/piece.jpg", engineering_status: "skipped", slot_type: "feed" });
const three = [post("2026-11-29"), post("2026-11-30"), post("2026-12-01")];

Deno.test("one ready post every day covers the next three daily slots", () => {
  assertEquals(socialQueueHealth(three, "2026-11-28T16:01:00Z", false, now).alert, false);
});
Deno.test("multiple posts on one date cannot mask a missing daily post", () => {
  const health = socialQueueHealth([three[0], three[0], three[2]], now.toISOString(), false, now);
  assertEquals(health.missing, ["2026-11-30"]);
  assertEquals(health.alert, true);
});
Deno.test("drafts and unfinished media never count as daily coverage", () => {
  for (const item of [{ ...three[0], status: "draft" }, { ...three[0], image_url: null },
    { ...three[0], engineering_status: "pending" }, { ...three[0], slot_type: "story" },
    { ...three[0], slot_type: "carousel", media_urls: ["https://example.com/one.jpg"] }]) {
    assertEquals(canPublish(item), false);
  }
});
Deno.test("36-hour posting gap is flagged even with a full future queue", () => {
  assertEquals(socialQueueHealth(three, "2026-11-19T13:00:00Z", false, now).stalled, true);
  assertEquals(socialQueueHealth(three, "2026-11-19T13:00:00Z", false, now).alert, true);
});
Deno.test("paused publishing or a post more than three hours late triggers an alert", () => {
  assertEquals(socialQueueHealth(three, now.toISOString(), true, now).alert, true);
  assertEquals(socialQueueHealth([...three, post("2026-11-28")], now.toISOString(), false, now).overdue, 1);
});