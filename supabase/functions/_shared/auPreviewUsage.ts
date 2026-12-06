import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

export const AU_AI_PREVIEWS_PER_DAY = 4;

export async function hashAuIp(ip: string) {
  const data = new TextEncoder().encode(`nyzora-au-keepsake:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function requestIp(req: Request) {
  return (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "")
    .split(",")[0].trim() || "unknown";
}

/** AI portraits and on-demand sculpture previews share one AU rolling-24h allowance. */
export async function countAuAiPreviews(
  admin: SupabaseClient,
  identity: { userId: string | null; ipHash: string },
) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  let portraitQuery = admin
    .from("au_keepsake_previews")
    .select("id", { count: "exact", head: true })
    .eq("design_path", "ai")
    .or("photo_screen.is.null,photo_screen.not.like.rejected%")
    .gte("created_at", since);
  let sculptureQuery = admin
    .from("originals_previews")
    .select("id", { count: "exact", head: true })
    .eq("personalization->>flow", "au_keepsake")
    .or("photo_screen.is.null,photo_screen.not.like.rejected%")
    .gte("created_at", since);
  if (identity.userId) {
    portraitQuery = portraitQuery.eq("user_id", identity.userId);
    sculptureQuery = sculptureQuery.eq("user_id", identity.userId);
  } else {
    portraitQuery = portraitQuery.is("user_id", null).eq("ip_hash", identity.ipHash);
    sculptureQuery = sculptureQuery.is("user_id", null).eq("ip_hash", identity.ipHash);
  }
  const [portraits, sculptures] = await Promise.all([portraitQuery, sculptureQuery]);
  return (portraits.count ?? 0) + (sculptures.count ?? 0);
}

export async function auPreviewAllowance(
  admin: SupabaseClient,
  identity: { userId: string | null; ipHash: string },
) {
  let unlimited = false;
  if (identity.userId) {
    const { data } = await admin.rpc("has_role", { _user_id: identity.userId, _role: "admin" });
    unlimited = data === true;
  }
  const used = await countAuAiPreviews(admin, identity);
  return {
    unlimited,
    used,
    remaining: unlimited ? null : Math.max(0, AU_AI_PREVIEWS_PER_DAY - used),
    allowed: unlimited || used < AU_AI_PREVIEWS_PER_DAY,
  };
}
