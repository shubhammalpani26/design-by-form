import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@4";
import { sendAppEmail } from "../_shared/appEmail.ts";
import { hashAuIp, requestIp } from "../_shared/auPreviewUsage.ts";
import { decideReminder, MAX_OPTINS_PER_EMAIL_PER_DAY, MAX_OPTINS_PER_NETWORK_PER_DAY, MAX_PREVIEW_AGE_MS, normalizeEmail } from "../_shared/previewEmail.ts";
import { auPreviewReminderDueAt, auSavedPreviewExpired } from "../_shared/auSavedPreview.ts";
import { requireCaller, unauthorized } from "../_shared/requireCaller.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const SaveSchema = z.object({ action: z.literal("save"), previewId: z.string().uuid(), email: z.string().max(254) });
const RestoreSchema = z.object({ action: z.literal("restore"), token: z.string().regex(/^[a-f0-9]{48}$/) });
const ReminderSchema = z.object({ action: z.literal("reminders") });
const RequestSchema = z.discriminatedUnion("action", [SaveSchema, RestoreSchema, ReminderSchema]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Please enter a valid email and try again." }, 400);
  const body = parsed.data;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const ipHash = await hashAuIp(requestIp(req));
  let userId: string | null = null;
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (token) {
    const { data } = await admin.auth.getUser(token);
    userId = data?.user?.id ?? null;
  }

  try {
    if (body.action === "restore") {
      const { data: optin } = await admin.from("au_keepsake_email_optins").select("preview_id, created_at").eq("token", body.token).maybeSingle();
      if (!optin) return json({ error: "That saved preview could not be found." }, 404);
      if (auSavedPreviewExpired(new Date(optin.created_at))) return json({ error: "This design's 48-hour save period has ended. Please create a fresh design." }, 410);
      const { data: preview } = await admin.from("au_keepsake_previews").select("id, pet_name, design_path, preview_image_url, source_paths, low_resolution, image_width, image_height, approved_at, sculpture_preview_id, sculpture_preview_url").eq("id", optin.preview_id).maybeSingle();
      if (!preview?.preview_image_url) return json({ error: "That saved preview could not be found." }, 404);
      const sourceImageUrls: string[] = [];
      for (const path of preview.source_paths ?? []) {
        const { data } = await admin.storage.from("au-keepsake-uploads").createSignedUrl(path, 3600);
        if (data?.signedUrl) sourceImageUrls.push(data.signedUrl);
      }
      return json({
        previewId: preview.id,
        petName: preview.pet_name,
        designPath: preview.design_path,
        previewUrl: preview.preview_image_url,
        sourceImageUrls,
        lowResolution: preview.low_resolution,
        width: preview.image_width,
        height: preview.image_height,
        approvedAt: preview.approved_at,
        sculpturePreviewId: preview.sculpture_preview_id,
        sculpturePreviewUrl: preview.sculpture_preview_url,
      });
    }

    if (body.action === "save") {
      const email = normalizeEmail(body.email);
      if (!email) return json({ error: "Please enter a valid email address." }, 400);
      const { data: preview } = await admin.from("au_keepsake_previews").select("id, user_id, ip_hash, pet_name, preview_image_url, created_at").eq("id", body.previewId).maybeSingle();
      const owns = preview && ((userId && preview.user_id === userId) || preview.ip_hash === ipHash);
      if (!preview?.preview_image_url || !owns) return json({ error: "We couldn't email this preview from here. Try again on the device that created it." }, 404);
      if (Date.now() - new Date(preview.created_at).getTime() > MAX_PREVIEW_AGE_MS) return json({ error: "This preview is too old to email. Please create a fresh one." }, 410);
      const { data: existing } = await admin.from("au_keepsake_email_optins").select("id, token, sent_at").eq("preview_id", preview.id).eq("email", email).maybeSingle();
      if (existing?.sent_at) return json({ ok: true, alreadySent: true });
      let row = existing;
      if (!row) {
        const since = new Date(Date.now() - 86_400_000).toISOString();
        const [{ count: byNetwork }, { count: byEmail }] = await Promise.all([
          admin.from("au_keepsake_email_optins").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since),
          admin.from("au_keepsake_email_optins").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since),
        ]);
        if ((byNetwork ?? 0) >= MAX_OPTINS_PER_NETWORK_PER_DAY || (byEmail ?? 0) >= MAX_OPTINS_PER_EMAIL_PER_DAY) return json({ error: "You've saved a few previews today. Please try again tomorrow." }, 429);
        const { data: inserted, error } = await admin.from("au_keepsake_email_optins").insert({ preview_id: preview.id, email, ip_hash: ipHash, user_id: userId, reminder_due_at: auPreviewReminderDueAt(new Date()).toISOString() }).select("id, token, sent_at").single();
        if (error || !inserted) return json({ error: "We couldn't save that email. Please try again." }, 500);
        row = inserted;
      }
      const link = `https://nyzora.ai/au/pet-keepsakes?saved=${encodeURIComponent(row.token)}`;
      const result = await sendAppEmail("au-keepsake-preview-saved", email, { templateData: { petName: preview.pet_name, previewUrl: preview.preview_image_url, link }, idempotencyKey: `au-preview-saved-${row.id}`, replyTo: "contact@nyzora.ai" });
      if (result.sent) {
        await admin.from("au_keepsake_email_optins").update({ sent_at: new Date().toISOString() }).eq("id", row.id);
        return json({ ok: true });
      }
      await admin.from("au_keepsake_email_optins").update({ reminder_skipped_reason: result.reason === "recipient_suppressed" ? "suppressed" : "first_send_failed" }).eq("id", row.id);
      return json({ error: result.reason === "recipient_suppressed" ? "This address has turned off Nyzora emails." : "We couldn't send the email just now. Please try again." }, 502);
    }

    const caller = await requireCaller(req);
    if (!caller || caller.kind !== "service") return unauthorized(corsHeaders);
    const { data: due } = await admin.from("au_keepsake_email_optins").select("id, preview_id, email, token, created_at").is("reminder_sent_at", null).is("reminder_skipped_reason", null).lte("reminder_due_at", new Date().toISOString()).order("reminder_due_at").limit(50);
    const outcome = { checked: due?.length ?? 0, sent: 0, skipped: 0, failed: 0 };
    for (const row of due ?? []) {
      if (auSavedPreviewExpired(new Date(row.created_at))) {
        await admin.from("au_keepsake_email_optins").update({ reminder_skipped_reason: "expired" }).eq("id", row.id);
        outcome.skipped++;
        continue;
      }
      const { data: claimed } = await admin.from("au_keepsake_email_optins").update({ reminder_sent_at: new Date().toISOString() }).eq("id", row.id).is("reminder_sent_at", null).select("id");
      if (!claimed?.length) continue;
      const [{ data: preview }, { count: paidPreview }, { count: paidEmail }] = await Promise.all([
        admin.from("au_keepsake_previews").select("id, pet_name, preview_image_url").eq("id", row.preview_id).maybeSingle(),
        admin.from("au_keepsake_orders").select("id", { count: "exact", head: true }).eq("preview_id", row.preview_id).eq("status", "paid"),
        admin.from("au_keepsake_orders").select("id", { count: "exact", head: true }).ilike("customer_email", row.email).eq("status", "paid"),
      ]);
      const decision = decideReminder({ now: new Date(), dueAt: new Date(), reminderSentAt: null, previewExists: Boolean(preview?.preview_image_url), hasPaidOrder: (paidPreview ?? 0) > 0 || (paidEmail ?? 0) > 0 });
      if (!decision.send) {
        await admin.from("au_keepsake_email_optins").update({ reminder_sent_at: null, reminder_skipped_reason: decision.reason }).eq("id", row.id);
        outcome.skipped++;
        continue;
      }
      const link = `https://nyzora.ai/au/pet-keepsakes?saved=${encodeURIComponent(row.token)}`;
      const result = await sendAppEmail("au-keepsake-preview-reminder", row.email, { templateData: { petName: preview!.pet_name, previewUrl: preview!.preview_image_url, link, reminder: true }, idempotencyKey: `au-preview-reminder-${row.id}`, replyTo: "contact@nyzora.ai" });
      if (result.sent) outcome.sent++;
      else {
        await admin.from("au_keepsake_email_optins").update({ reminder_sent_at: null, reminder_skipped_reason: result.reason === "recipient_suppressed" ? "suppressed" : "send_failed" }).eq("id", row.id);
        result.reason === "recipient_suppressed" ? outcome.skipped++ : outcome.failed++;
      }
    }
    return json({ ok: true, ...outcome });
  } catch (error) {
    console.error("au-keepsake-email error", error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
