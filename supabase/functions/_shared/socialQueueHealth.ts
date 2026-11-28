export type QueuePost = {
  scheduled_at: string;
  status: string;
  image_url: string | null;
  engineering_status: string;
  slot_type: string;
  media_urls?: unknown;
};

export function canPublish(post: QueuePost): boolean {
  return ["ready", "publishing"].includes(post.status) &&
    ["pass", "skipped", "advisory_fail"].includes(post.engineering_status) &&
    Boolean(post.image_url?.trim()) && post.slot_type !== "story" &&
    (post.slot_type !== "carousel" || (Array.isArray(post.media_urls) &&
      post.media_urls.length >= 2 && post.media_urls.length <= 10 &&
      post.media_urls.every((url) => typeof url === "string" && Boolean(url.trim()))));
}

/** One post per day at 16:00 UTC. Duplicates on one day cannot cover a missing day. */
export function socialQueueHealth(posts: QueuePost[], lastPublished: string | null,
  paused: boolean, now = new Date()) {
  const ready = posts.filter(canPublish);
  const required: string[] = [];
  for (let offset = 0; required.length < 3; offset++) {
    const slot = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset, 16));
    if (slot > now) required.push(slot.toISOString().slice(0, 10));
  }
  const covered = new Set(ready.filter((post) => Date.parse(post.scheduled_at) > now.getTime())
    .map((post) => post.scheduled_at.slice(0, 10)));
  const missing = required.filter((day) => !covered.has(day));
  const overdue = ready.filter((post) => Date.parse(post.scheduled_at) < now.getTime() - 3 * 3_600_000).length;
  const stalled = !lastPublished || Date.parse(lastPublished) < now.getTime() - 36 * 3_600_000;
  return { alert: paused || stalled || overdue > 0 || missing.length > 0,
    paused, stalled, overdue, missing, coveredDays: required.length - missing.length };
}