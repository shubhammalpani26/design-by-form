import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@4.4.3";
import { createOpenAI } from "npm:@ai-sdk/openai@4.0.106";
import { Output, streamText } from "npm:ai@7.0.159";
import { generateStructured, LOVABLE_AI_GATEWAY_URL } from "../_shared/responses.ts";
import { createLovableAiGatewayRunIdFetch, getLovableAiGatewayRunId } from "../_shared/run-id.ts";
import { requireCaller } from "../_shared/requireCaller.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { PIECES_PHOTO_ALT, PIECES_PHOTO_CAPTION, PIECES_PHOTO_CID, PIECES_PHOTO_JPEG_B64 } from "../_shared/outreachPhoto.ts";
import {
  classifyReply, ensureFirst30, ensurePartnerShare, isCareCategory, isSampleFirstStore, storeFirstEmail, BUSINESS_SHARE_LINE, CREATOR_SHARE_LINE, etDayStart, finalizeBody, MAX_DAILY_TOTAL, nextSendSlot, normalizeEmail, rawEmail,
  remainingToday, splitBatch, trackedLink, waveTimes, emailOnPage, findTargets, isCheckableUrl,
  followupEmail, followupReady, FOLLOWUP_AFTER_DAYS,
} from "../_shared/outreach.ts";

const PIECES_PHOTO = { cid: PIECES_PHOTO_CID, jpegBase64: PIECES_PHOTO_JPEG_B64, alt: PIECES_PHOTO_ALT, caption: PIECES_PHOTO_CAPTION };

/**
 * Admin "Outreach" tab: founder cold emails sent one-to-one from Shubham's
 * connected Gmail. Admin actions load contacts, prepare a batch (Lovable AI
 * writes a personal email per person), and schedule it in US-daytime waves.
 * The hourly scheduler ("run") sends due emails within the daily total and
 * reads replies/bounces/opt-outs back from Gmail. Nothing is sent outside the
 * daily total or the 9am–6pm Eastern window.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Cost: short templated emails use the low-cost model; web research keeps a
// mid-tier model so it stays strict about only using emails printed on the page.
const DRAFT_MODEL = "openai/gpt-6-luna";
const RESEARCH_MODEL = "openai/gpt-6.1-sol";
const GMAIL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me";
const DRAFT_CHUNK = 6;
const SEND_PER_RUN = 25;
const COLS =
  "id, category_slug, email, contact_name, org_name, website, instagram, city, state, followers, personal_detail, source_url, status, outcome, subject, body, scheduled_for, sent_at, replied_at, reply_snippet, last_error, created_at, followup_status, followup_scheduled_for, followup_sent_at, followup_error";

type Admin = SupabaseClient;

const CATEGORY_ALIASES: Record<string, string> = {
  petfluencer: "petfluencers", petfluencers: "petfluencers", creators: "petfluencers", influencers: "petfluencers",
  "pet parents": "petfluencers",
  pet_boutiques: "pet_boutiques", "pet boutiques": "pet_boutiques", "pet boutiques & gift shops": "pet_boutiques",
  "pet gift shops": "pet_boutiques", boutiques: "pet_boutiques",
  vet_groomers: "vet_groomers", "veterinary clinics": "vet_groomers", "vet clinics": "vet_groomers",
  "vet clinics & groomers": "vet_groomers", groomers: "vet_groomers",
  memorial_stores: "memorial_stores", "pet memorial stores": "memorial_stores", "online memorial stores": "memorial_stores",
  "pet memorial & gift shops": "memorial_stores",
};

function gmailHeaders() {
  const lovable = Deno.env.get("LOVABLE_API_KEY");
  const gmail = Deno.env.get("GOOGLE_MAIL_API_KEY");
  if (!lovable || !gmail) throw new Error("Gmail is not connected to this project");
  return { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": gmail, "Content-Type": "application/json" };
}

class GmailError extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

async function gmail(method: string, path: string, body?: unknown) {
  const r = await fetch(`${GMAIL}${path}`, {
    method, headers: gmailHeaders(), body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) {
    console.error(`Gmail ${method} ${path.split("?")[0]} [${r.status}]: ${text.slice(0, 300)}`);
    let msg = `Gmail error ${r.status}`;
    try { msg = JSON.parse(text)?.error?.message ?? msg; } catch { /* keep */ }
    throw new GmailError(r.status, msg);
  }
  return text ? JSON.parse(text) : {};
}

async function settingsOf(admin: Admin) {
  const { data } = await admin.from("outreach_settings").select("daily_total, wave_size, paused, pause_reason, last_sync_at").eq("id", 1).single();
  return data ?? { daily_total: 25, wave_size: 20, paused: false, pause_reason: null, last_sync_at: null };
}

async function sentTodayCount(admin: Admin) {
  // First emails and follow-ups share one daily total: it's all the same Gmail.
  const start = etDayStart(new Date()).toISOString();
  const [{ count: first }, { count: follow }] = await Promise.all([
    admin.from("outreach_contacts").select("id", { count: "exact", head: true }).gte("sent_at", start),
    admin.from("outreach_contacts").select("id", { count: "exact", head: true }).gte("followup_sent_at", start),
  ]);
  return (first ?? 0) + (follow ?? 0);
}

// ------------------------------------------------------------------ replies
async function syncReplies(admin: Admin, includeExistingReplies = false) {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const statuses = includeExistingReplies ? ["sent", "replied"] : ["sent"];
  let query = admin.from("outreach_contacts").select("id, gmail_thread_id, replied_at")
    .in("status", statuses).not("gmail_thread_id", "is", null);
  if (!includeExistingReplies) query = query.or(`sent_at.gte.${since},followup_sent_at.gte.${since}`);
  const { data: open, error: openError } = await query.limit(2000);
  if (openError) throw new Error(openError.message);
  const byThread = new Map((open ?? []).map((c) => [c.gmail_thread_id as string, c.id as string]));
  const lastReply = new Map((open ?? []).map(c => [c.id, c.replied_at]));
  let updated = 0;
  if (byThread.size) {
    const list = await gmail("GET", `/messages?q=${encodeURIComponent("newer_than:30d -from:me")}&maxResults=300&fields=messages(id,threadId)`);
    const hits = new Map<string, string>(); // threadId -> latest message id
    for (const m of list.messages ?? []) if (byThread.has(m.threadId) && !hits.has(m.threadId)) hits.set(m.threadId, m.id);
    for (const [threadId, msgId] of [...hits].slice(0, 40)) {
      const m = await gmail("GET", `/messages/${msgId}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&fields=snippet,internalDate,payload/headers`);
      const hdr = (n: string) => (m.payload?.headers ?? []).find((h: any) => h.name?.toLowerCase() === n)?.value ?? "";
      const kind = classifyReply(hdr("from"), hdr("subject"), m.snippet ?? "");
      const contactId = byThread.get(threadId);
      if (!contactId) continue;
      const repliedAt = new Date(Number(m.internalDate) || Date.now()).toISOString();
      if (lastReply.get(contactId) && repliedAt <= String(lastReply.get(contactId))) continue;
      const { data: changed, error: updateError } = await admin.from("outreach_contacts").update({
        status: kind,
        replied_at: repliedAt,
        reply_snippet: String(m.snippet ?? "").slice(0, 300),
      }).eq("id", contactId).in("status", statuses).select("id");
      if (updateError) throw new Error(updateError.message);
      updated += changed?.length ?? 0;
    }
  }
  await admin.from("outreach_settings").update({ last_sync_at: new Date().toISOString() }).eq("id", 1);
  return updated;
}

// ------------------------------------------------------------------ sending
async function sendDue(admin: Admin) {
  const s = await settingsOf(admin);
  if (s.paused) return { sent: 0, note: "Sending is paused" };
  const now = new Date();
  if (nextSendSlot(now).getTime() !== now.getTime()) return { sent: 0, note: "Outside US daytime" };
  const left = remainingToday(s.daily_total, await sentTodayCount(admin));
  if (left <= 0) return { sent: 0, note: "Daily total reached" };

  const { data: claimed, error } = await admin.rpc("claim_outreach_due", { p_limit: Math.min(left, SEND_PER_RUN) });
  if (error) throw error;
  const rows = (claimed ?? []) as any[];
  let sent = 0;
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i];
    try {
      if (!c.subject || !c.body) throw new GmailError(400, "Email has no text");
      if (isSampleFirstStore(c.category_slug)) {
        const first = storeFirstEmail(c.subject, c.body, c.category_slug);
        c.subject = first.subject;
        c.body = finalizeBody(first.body);
        const { error: saveError } = await admin.from("outreach_contacts").update({
          subject: c.subject, body: c.body,
        }).eq("id", c.id).eq("status", "sending");
        if (saveError) throw saveError;
      }
      const r = await gmail("POST", "/messages/send", { raw: rawEmail(c.email, c.subject, c.body, PIECES_PHOTO) });
      await admin.from("outreach_contacts").update({
        status: "sent", sent_at: new Date().toISOString(), gmail_message_id: r.id ?? null,
        gmail_thread_id: r.threadId ?? null, last_error: null,
      }).eq("id", c.id);
      sent++;
    } catch (e) {
      const status = e instanceof GmailError ? e.status : 0;
      const msg = e instanceof Error ? e.message : String(e);
      const rest = rows.slice(i).map((r) => r.id);
      if (status === 429 || status >= 500) {
        // Google is busy: put this and the rest back for the next run.
        await admin.from("outreach_contacts").update({ status: "scheduled", last_error: msg })
          .in("id", rest);
        return { sent, note: "Gmail asked us to slow down; the rest will go next hour" };
      }
      if (status === 401 || status === 403) {
        await admin.from("outreach_contacts").update({ status: "scheduled", last_error: msg }).in("id", rest);
        await admin.from("outreach_settings").update({ paused: true, pause_reason: `Gmail refused: ${msg}` }).eq("id", 1);
        return { sent, note: "Gmail refused the send; sending is paused" };
      }
      await admin.from("outreach_contacts").update({ status: "failed", last_error: msg }).eq("id", c.id);
    }
    if (i < rows.length - 1) await new Promise((r) => setTimeout(r, 2500));
  }
  return { sent };
}

// ------------------------------------------------------------- follow-ups
const READY_COLS = "id, category_slug, email, subject, body, status, outcome, sent_at, gmail_thread_id, gmail_message_id, followup_status";

/** Everyone who may get their one follow-up right now (first email 4+ days old, no answer). */
async function followupReadyRows(admin: Admin) {
  const cutoff = new Date(Date.now() - FOLLOWUP_AFTER_DAYS * 86_400_000).toISOString();
  const { data } = await admin.from("outreach_contacts").select(READY_COLS)
    .eq("status", "sent").is("outcome", null).is("followup_status", null)
    .not("gmail_thread_id", "is", null).not("gmail_message_id", "is", null)
    .lte("sent_at", cutoff).order("sent_at").limit(1000);
  const now = new Date();
  return ((data ?? []) as any[]).filter((c) => followupReady(c, now));
}

async function sendFollowupsDue(admin: Admin) {
  const s = await settingsOf(admin);
  if (s.paused) return { followupsSent: 0 };
  const now = new Date();
  if (nextSendSlot(now).getTime() !== now.getTime()) return { followupsSent: 0 };
  const left = remainingToday(s.daily_total, await sentTodayCount(admin));
  if (left <= 0) return { followupsSent: 0 };
  const { data: claimed, error } = await admin.rpc("claim_outreach_followups_due", { p_limit: Math.min(left, SEND_PER_RUN) });
  if (error) throw error;
  const rows = (claimed ?? []) as any[];
  let sent = 0;
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i];
    try {
      // Keep care wording and the no-commercial-terms-until-reply rule in old queues.
      if (isCareCategory(c.category_slug) || isSampleFirstStore(c.category_slug)) {
        const f = followupEmail(c, false, c.category_slug);
        c.followup_subject = f.subject;
        c.followup_body = f.body;
        const { error: saveError } = await admin.from("outreach_contacts").update({
          followup_subject: f.subject, followup_body: f.body,
        }).eq("id", c.id).eq("followup_status", "sending");
        if (saveError) throw saveError;
      }
      if (!c.followup_subject || !c.followup_body || !c.gmail_thread_id) throw new GmailError(400, "Follow-up has no text or thread");
      const orig = await gmail("GET", `/messages/${c.gmail_message_id}?format=metadata&metadataHeaders=Message-ID&fields=payload/headers`);
      const msgId = (orig.payload?.headers ?? []).find((h: any) => h.name?.toLowerCase() === "message-id")?.value ?? null;
      const r = await gmail("POST", "/messages/send", {
        raw: rawEmail(c.email, c.followup_subject, c.followup_body, PIECES_PHOTO, msgId), threadId: c.gmail_thread_id,
      });
      await admin.from("outreach_contacts").update({
        followup_status: "sent", followup_sent_at: new Date().toISOString(), followup_message_id: r.id ?? null, followup_error: null,
      }).eq("id", c.id);
      sent++;
    } catch (e) {
      const status = e instanceof GmailError ? e.status : 0;
      const msg = e instanceof Error ? e.message : String(e);
      const rest = rows.slice(i).map((r) => r.id);
      if (status === 429 || status >= 500 || status === 401 || status === 403) {
        await admin.from("outreach_contacts").update({ followup_status: "scheduled", followup_error: msg }).in("id", rest);
        if (status === 401 || status === 403) {
          await admin.from("outreach_settings").update({ paused: true, pause_reason: `Gmail refused: ${msg}` }).eq("id", 1);
        }
        return { followupsSent: sent, followupNote: "Gmail asked us to wait; the rest go next hour" };
      }
      await admin.from("outreach_contacts").update({ followup_status: "failed", followup_error: msg }).eq("id", c.id);
    }
    if (i < rows.length - 1) await new Promise((r) => setTimeout(r, 2500));
  }
  return { followupsSent: sent };
}

// ------------------------------------------------------------------ writing
const EmailsSchema = z.object({
  emails: z.array(z.object({ line: z.number().int(), subject: z.string(), body: z.string() })),
});

const INSTRUCTIONS = `You write short, personal first-contact emails for Shubham, founder of Nyzora (nyzora.ai).
Nyzora turns a photo of a pet into a personalised sculpture (a bust on a plinth with the pet's name raised on the front), one solid colour, made to order in the USA and shipped in 7–8 business days. Sizes from $59.

For each person you get: their category, the offer for that category, and what we know about them.
Write ONE email per person. It must read like a real note from a founder, not terms and conditions.

Subject: under 45 characters, personal, no hype, no emojis, no ALL CAPS. Sentence case. E.g. "A little gift for Rosebud?" or "A sculpture for your front desk?".

Body: 60–90 words, plain text, first person as Shubham, short paragraphs.
A real photo of two finished pieces (Nyra the dog and Nalaa the cat) is inserted automatically right after your hook paragraph, so the paragraph after the hook may refer to it naturally (e.g. "These are two we made recently."). Never describe the photo in detail and never write a caption.
- Greeting: "Hi [first name]," on its own line if a real first name is known; otherwise "Hi there," (creators) or "Hi [business name] team," (businesses). Never copy notes such as "unverified", "per LinkedIn" or brackets into the email.
- Hook (the paragraph right after the greeting): one or two sentences with one specific, genuine detail from what we know (their pet's name, a recent post, what the shop is known for). Never invent details; if we know little, keep it simple.

For CREATORS (petfluencers), after the hook:
  1. "I'd love to send you a free sculpture of [pet], made from your favourite photo of them."
  2. One sentence: if they love it, all we'd ask is one honest photo or video shared as a Collab post with @nyzora (with #gifted), and that we can reshare it with credit.
  3. You MUST include this sentence, worded naturally, with the exact percentages: "${CREATOR_SHARE_LINE}" Never give a range, "up to", "commission", or different percentages.
  4. You MUST include this sentence, worded naturally: "We're choosing our first 30 creator partners this month." (true; no other urgency).
  5. Ask, in one sentence: reply with a favourite photo of [pet], the name they'd like on it, and the delivery address to ship it to (if the pet's name is unknown: "a favourite photo, your pet's name and your delivery address").
  Do NOT mention "organic only", "no paid ads", "while live", statements, or other fine print — that comes later when they reply.

For BUSINESSES, after the hook (product first, terms after):
  1. The free display piece for their front desk in one sentence (no cost, no commitment).
  2. You MUST include this sentence once, as its own short paragraph, worded naturally, with the exact percentages: "${BUSINESS_SHARE_LINE}" Never give a range, "up to", or different percentages, and never say "commission structure", "terms apply" or similar.
  3. Ask, in one sentence: reply with a photo of a pet they'd like made, its name, and the delivery address for the shop.
  No urgency of any kind. No other fine print — that comes later when they reply.

For CARE partners (category marked "care": veterinary clinics, groomers, mobile hospice vets, pet memorial services), REPLACE the business steps above with:
  Tone: a thoughtful, professional founder note; calm and respectful, never salesy.
  1. Offer a complimentary custom memorial sculpture sample, made from a photo of a pet of their choice.
  2. One sentence: Nyzora handles all the custom modelling, production, remakes and customer care directly with families, so there is zero admin for their team.
  3. Ask, in one sentence: reply with a photo of the pet they'd like made and the delivery address to send their sample.
  NEVER mention commission, affiliate, referral codes, discounts, percentages, earnings or payouts. No urgency.

For STORES (pet_boutiques and memorial_stores), override ALL commercial business instructions above:
  Lead with a complimentary custom sample made from a pet photo, no commitment. For memorial_stores keep the thoughtful memorial-sample and zero-admin care wording above.
  Add just one soft line: "We also have a partner program for shops, happy to share details."
  Ask for a pet photo, pet name and delivery address (memorial_stores: pet photo and sample delivery address).
  NO numbers, prices, discounts, commissions, percentages, payouts, earnings, affiliate terms, codes or bulk pricing anywhere in the subject or body. These details are shared only after they reply. No urgency.
  vet_groomers are NOT stores: leave their care instructions unchanged, with no partner-program line.

Both:
- If "detail" is given, use it as the hook; it is already verified, do not look anything else up.
- Put the link given for that person exactly once, as the LAST paragraph, on its own line after "More pieces:".
- Never mention AI, artificial intelligence, 3D printing, or generated images. Never write as if anyone is grieving; keep it a celebration of pets. Memorial businesses are partners, not bereaved customers.
- Do NOT add a sign-off, signature, or opt-out line — they are added automatically.
Return the line number you were given for each person.`;

async function draftChunk(req: Request, admin: Admin) {
  const { data: rows } = await admin.from("outreach_contacts").select(COLS).eq("status", "selected")
    .order("created_at").limit(DRAFT_CHUNK);
  if (!rows?.length) return { drafted: 0, remaining: 0 };
  const { data: cats } = await admin.from("outreach_categories").select("slug, name, kind, offer");
  const catBy = new Map((cats ?? []).map((c) => [c.slug, c]));
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

  const lines = rows.map((c, i) => {
    const cat = catBy.get(c.category_slug);
    const known = [
      c.contact_name && `name: ${c.contact_name}`, c.org_name && `account/business: ${c.org_name}`,
      c.instagram && `instagram: @${String(c.instagram).replace(/^@/, "")}`, c.city && `city: ${c.city}`,
      c.state && `state: ${c.state}`, c.followers && `followers: ${c.followers}`,
      c.personal_detail && `detail: ${c.personal_detail}`, c.website && `website: ${c.website}`,
    ].filter(Boolean).join("; ");
    const offer = isCareCategory(c.category_slug) ? "complimentary custom memorial sculpture sample (no commercial terms)"
      : isSampleFirstStore(c.category_slug) ? "complimentary custom display sample (no commercial terms)" : cat?.offer ?? "";
    return `LINE ${i + 1}\ncategory: ${cat?.name ?? c.category_slug} [${c.category_slug}] (${isCareCategory(c.category_slug) ? "care" : cat?.kind ?? "business"})\noffer: ${offer}\nlink: ${trackedLink(c.category_slug)}\nwhat we know: ${known || "very little"}`;
  });

  const out = await generateStructured(
    req, { apiKey, model: DRAFT_MODEL, reasoningEffort: "low" }, EmailsSchema,
    [{ role: "user", content: lines.join("\n\n") }],
    INSTRUCTIONS,
  );
  let drafted = 0;
  for (const e of out.emails) {
    const c = rows[e.line - 1];
    if (!c || !e.subject.trim() || !e.body.trim()) continue;
    let body = e.body.trim();
    const link = trackedLink(c.category_slug);
    if (!body.includes(link)) body = `${body}\n\nYou can see the pieces here:\n${link}`;
    const kind = catBy.get(c.category_slug)?.kind ?? "business";
    body = ensurePartnerShare(body, kind === "creator", c.category_slug);
    body = ensureFirst30(body, kind === "creator");
    const first = storeFirstEmail(e.subject.trim(), body, c.category_slug);
    await admin.from("outreach_contacts").update({
      status: "drafted", subject: first.subject.slice(0, 120), body: finalizeBody(first.body),
      drafted_at: new Date().toISOString(), last_error: null,
    }).eq("id", c.id).eq("status", "selected");
    drafted++;
  }
  const { count } = await admin.from("outreach_contacts").select("id", { count: "exact", head: true }).eq("status", "selected");
  return { drafted, remaining: count ?? 0 };
}

// ------------------------------------------------------------ finding people
const FIND_PER_CALL = 8;
const US_STATES = ["Alabama","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","Florida","Georgia","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","Tennessee","Texas","Utah","Vermont","Virginia","Washington","Wisconsin"];

const WHO_TO_FIND: Record<string, string> = {
  petfluencers: "US-based pet content creators (Instagram/TikTok accounts about one or more pets) with roughly 2,000–30,000 followers, family-friendly, who publish a contact or collaboration email on a public web page you can open: their own website or blog contact page, a media kit, or a Linktree/Beacons/Stan/Carrd page. Good searches: \"dog\" OR \"cat\" \"collabs\" \"email\" site:linktr.ee; \"pet influencer\" \"media kit\" \"@gmail.com\"; \"my dog\" blog \"contact me\" \"brand collaborations\". Skip celebrity accounts, agencies, breeders, rescues asking for donations, and accounts about a pet that recently died.",
  pet_boutiques: "independent US pet boutiques, pet bakeries and pet gift shops (not chains like Petco/PetSmart) that publish a contact email on their own website.",
  vet_groomers: "independent US veterinary clinics, dog groomers and pet spas (not chains like Banfield/VCA/Petco Grooming) that publish a contact email on their own website.",
  memorial_stores: "US businesses that sell pet memorial products or keepsakes (urns, memorial jewellery, portraits, memorial gift shops) and publish a contact email on their own website. Contact them as a business, never as grieving customers.",
};

const FoundSchema = z.object({
  people: z.array(z.object({
    first_name: z.string().nullable(),
    org_name: z.string().nullable(),
    email: z.string(),
    instagram: z.string().nullable(),
    website: z.string().nullable(),
    city: z.string().nullable(),
    state: z.string().nullable(),
    followers: z.number().nullable(),
    personal_detail: z.string(),
    source_url: z.string(),
  })),
});

/** Web search answers end sentences with "([site](url))"; the email writer only needs the fact. */
const stripCitations = (t: string | null | undefined) =>
  (t ?? "").split(/(?<=[.!?])\s+/).filter((x) => !/(could not|couldn't|unable to) (be )?verif|unverified/i.test(x)).join(" ").replace(/\s*\(\[[^\]]*\]\([^)]*\)\)/g, "").replace(/\s*\[[^\]]*\]\(https?:[^)]*\)/g, "").replace(/\s+/g, " ").trim();

const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|icloud|aol|live|msn|me|proton|protonmail)\./i;

async function fetchText(u: URL): Promise<string | null> {
  try {
    const r = await fetch(u, {
      redirect: "follow", signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NyzoraOutreach/1.0)", Accept: "text/html,*/*" },
    });
    if (!r.ok || !isCheckableUrl(r.url)) return null;
    return (await r.text()).slice(0, 800_000);
  } catch { return null; }
}

/** The address must be printed on the cited page (or the business site's contact page). */
async function emailIsPublished(email: string, sourceUrl: string, website: string | null): Promise<string | null> {
  const pages: URL[] = [];
  const src = isCheckableUrl(sourceUrl);
  if (src) pages.push(src);
  const site = isCheckableUrl(website ?? "") ??
    (!FREE_MAIL.test(email) ? isCheckableUrl(`https://${email.split("@")[1]}/`) : null);
  if (site) for (const path of ["/", "/contact", "/contact-us", "/pages/contact"]) pages.push(new URL(path, site.origin));
  const tried = new Set<string>();
  for (const u of pages) {
    if (tried.has(u.href) || tried.size >= 5) continue;
    tried.add(u.href);
    const html = await fetchText(u);
    if (html && emailOnPage(html, email)) return u.href;
  }
  return null;
}

async function domainTakesMail(email: string): Promise<boolean> {
  try {
    const mx = await Deno.resolveDns(email.split("@")[1], "MX");
    return mx.length > 0;
  } catch (e) {
    // NotFound = no mail server; anything else (DNS API unavailable) shouldn't block.
    return !(e instanceof Deno.errors.NotFound);
  }
}

async function findPeople(admin: Admin, req: Request, slug: string, want: number) {
  const { data: cat } = await admin.from("outreach_categories").select("slug, name, kind").eq("slug", slug).maybeSingle();
  if (!cat) throw new Error("Unknown category");
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");
  const n = Math.min(FIND_PER_CALL, Math.max(1, Math.floor(want)));

  const { data: known } = await admin.from("outreach_contacts").select("email, org_name, contact_name, instagram")
    .eq("category_slug", slug).order("created_at", { ascending: false }).limit(300);
  const avoid = (known ?? []).map((k) => k.instagram ? `@${k.instagram}` : k.org_name || k.contact_name || k.email).filter(Boolean);
  const states = [...US_STATES].sort(() => Math.random() - 0.5).slice(0, 3);

  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(req));
  const provider = createOpenAI({
    baseURL: LOVABLE_AI_GATEWAY_URL, apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  let streamError: unknown = null;
  const result = streamText({
    model: provider.responses(RESEARCH_MODEL),
    instructions: `You research outreach contacts for Nyzora, a small US brand that turns a pet photo into a personalised sculpture.
Use web search. Return only real, currently operating people/businesses.
STRICT: every email must be printed on the exact page you give as source_url (a normal website page, not Instagram/Facebook/TikTok). Never guess or construct an email (no "info@domain" unless the page shows it). If you can't find a published email, leave that person out.
personal_detail: one short, true, specific thing from their page or posts (their pet's name and breed, what the shop is known for). No flattery, no invented facts.
first_name: the real first name of the person who would read the email if the page shows it, else null.
followers: approximate follower count for creators if shown, else null.
personal_detail is read by the email writer, so it holds only the fact itself — never research notes like "could not be verified" or follower caveats.`,
    messages: [{
      role: "user",
      content: `Find ${n} ${WHO_TO_FIND[slug] ?? cat.name}
Look mainly in ${states.join(", ")} (other US states are fine if needed).
Do NOT include any of these (already contacted): ${avoid.slice(0, 250).join("; ") || "none yet"}.`,
    }],
    tools: { web_search: provider.tools.webSearch({ searchContextSize: "medium" }) },
    output: Output.object({ schema: FoundSchema }),
    abortSignal: req.signal,
    onError: ({ error }) => { streamError = error; },
    providerOptions: { openai: { store: false, forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", include: ["reasoning.encrypted_content"] } },
  });
  let found: z.infer<typeof FoundSchema>;
  try { found = (await result.output) as z.infer<typeof FoundSchema>; } catch (e) { throw streamError ?? e; }

  const knownEmails = new Set((known ?? []).map((k) => String(k.email).toLowerCase()));
  const candidates = found.people
    .map((p) => ({ ...p, email: normalizeEmail(p.email) }))
    .filter((p): p is typeof p & { email: string } => !!p.email && !knownEmails.has(p.email));
  const unique = [...new Map(candidates.map((p) => [p.email, p])).values()];

  const checked = await Promise.all(unique.map(async (p) => {
    const proof = await emailIsPublished(p.email, p.source_url, p.website);
    if (!proof || !(await domainTakesMail(p.email))) return null;
    return { p, proof };
  }));
  const rows = checked.filter(Boolean).map((x) => {
    const { p, proof } = x!;
    return {
      category_slug: slug, email: p.email, contact_name: cleanName(p.first_name), org_name: p.org_name?.trim() || null,
      website: p.website || null, instagram: p.instagram ? p.instagram.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "") : null,
      city: p.city || null, state: p.state || null,
      followers: p.followers && p.followers > 0 ? Math.round(p.followers) : null,
      personal_detail: stripCitations(p.personal_detail).slice(0, 400) || null, source_url: proof.slice(0, 400), source: "research",
    };
  });
  // Another category may already hold the same address: never email anyone twice.
  let added = 0;
  if (rows.length) {
    const { data: dup } = await admin.from("outreach_contacts").select("email").in("email", rows.map((r) => r.email));
    const taken = new Set((dup ?? []).map((d) => String(d.email).toLowerCase()));
    const fresh = rows.filter((r) => !taken.has(r.email));
    if (fresh.length) {
      const { error } = await admin.from("outreach_contacts").insert(fresh);
      if (error) throw error;
    }
    added = fresh.length;
  }
  return { added, suggested: found.people.length, unverified: unique.length - rows.length };
}

// ------------------------------------------------------------------ handler
const cleanName = (v: string | null | undefined) => {
  const t = (v ?? "").replace(/\s*[\(\[][^\)\]]*[\)\]]\s*/g, " ").replace(/\s+/g, " ").trim();
  return t || null;
};

const Row = z.object({
  category: z.string().max(80).optional().nullable(),
  email: z.string().max(254),
  contact_name: z.string().max(120).optional().nullable(),
  org_name: z.string().max(160).optional().nullable(),
  website: z.string().max(300).optional().nullable(),
  instagram: z.string().max(80).optional().nullable(),
  city: z.string().max(80).optional().nullable(),
  state: z.string().max(40).optional().nullable(),
  followers: z.union([z.number(), z.string()]).optional().nullable(),
  personal_detail: z.string().max(400).optional().nullable(),
  source_url: z.string().max(400).optional().nullable(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const body = await req.json().catch(() => ({})) as Record<string, any>;
  const action = String(body.action ?? "");

  // Scheduler path: send due emails + read replies.
  if (action === "run") {
    // Managed hourly schedule signs with LOVABLE_CRON_SECRET; admins may also trigger it.
    let ok = Deno.env.get("LOVABLE_CRON_SECRET") ? authenticateCronRequest(req) === null : false;
    const caller = ok ? null : await requireCaller(req);
    if (!ok) ok = caller?.kind === "service";
    if (!ok && caller?.userId) {
      const { data } = await admin.rpc("has_role", { _user_id: caller.userId, _role: "admin" });
      ok = !!data;
    }
    if (!ok) return json({ error: "Unauthorized" }, 401);
    const result: Record<string, unknown> = {};
    try { result.replies = await syncReplies(admin); } catch (e) { result.syncError = String(e instanceof Error ? e.message : e); }
    try { Object.assign(result, await sendFollowupsDue(admin)); } catch (e) { result.followupError = String(e instanceof Error ? e.message : e); }
    try { Object.assign(result, await sendDue(admin)); } catch (e) { result.sendError = String(e instanceof Error ? e.message : e); }
    console.log("outreach run", result);
    return json(result);
  }

  // Everything else is admin-only.
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return json({ error: "Unauthorized" }, 401);
  const { data: u } = await admin.auth.getUser(jwt);
  if (!u?.user) return json({ error: "Unauthorized" }, 401);
  const { data: isAdmin } = await admin.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
  if (!isAdmin) return json({ error: "Admin only" }, 403);

  try {
    if (action === "overview") {
      const settings = await settingsOf(admin);
      const { data: cats } = await admin.from("outreach_categories").select("slug, name, kind, daily_share, offer, sort, active").order("sort");
      const { data: all } = await admin.from("outreach_contacts").select("category_slug, status, outcome, sent_at").limit(20000);
      const counts: Record<string, Record<string, number>> = {};
      const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
      let yesThisMonth = 0;
      for (const r of all ?? []) {
        const c = (counts[r.category_slug] ??= {});
        c[r.status] = (c[r.status] ?? 0) + 1;
        if (r.outcome === "yes") c.yes = (c.yes ?? 0) + 1;
        if (r.outcome === "yes" && r.sent_at && new Date(r.sent_at) >= monthStart) yesThisMonth++;
      }
      const { data: batch } = await admin.from("outreach_contacts").select(COLS)
        .in("status", ["selected", "drafted"]).order("category_slug").order("created_at").limit(300);
      const { data: scheduled } = await admin.from("outreach_contacts").select(COLS)
        .in("status", ["scheduled", "sending"]).order("scheduled_for").limit(300);
      let q = admin.from("outreach_contacts").select(COLS);
      if (body.category && body.category !== "all") q = q.eq("category_slug", body.category);
      if (body.status && body.status !== "all") q = q.eq("status", body.status);
      const search = typeof body.search === "string" ? body.search.trim() : "";
      if (search) {
        const term = search.replace(/[%,()]/g, " ");
        q = q.or(`email.ilike.%${term}%,contact_name.ilike.%${term}%,org_name.ilike.%${term}%,instagram.ilike.%${term}%,subject.ilike.%${term}%,reply_snippet.ilike.%${term}%`);
      }
      const { data: people } = await q.order("updated_at", { ascending: false }).limit(200);
      // Follow-ups: who's ready, what's queued, one sample of each kind.
      const kindOf = new Map((cats ?? []).map((c) => [c.slug, c.kind]));
      const ready = await followupReadyRows(admin);
      const readyBy: Record<string, number> = {};
      for (const r of ready) readyBy[r.category_slug] = (readyBy[r.category_slug] ?? 0) + 1;
      const sample = (creator: boolean) => {
        const r = ready.find((x) => (kindOf.get(x.category_slug) === "creator") === creator);
        return r ? { to: r.email, ...followupEmail(r, creator, r.category_slug) } : null;
      };
      const { data: fq } = await admin.from("outreach_contacts").select("id, email, contact_name, org_name, instagram, category_slug, followup_scheduled_for")
        .in("followup_status", ["scheduled", "sending"]).order("followup_scheduled_for").limit(300);
      const { count: fSent } = await admin.from("outreach_contacts").select("id", { count: "exact", head: true }).eq("followup_status", "sent");
      const followups = {
        ready: ready.length, readyBy, queued: fq ?? [], sent: fSent ?? 0, afterDays: FOLLOWUP_AFTER_DAYS,
        samples: { creator: sample(true), business: sample(false) },
      };
      return json({
        followups,
        settings, categories: cats ?? [], counts, batch: batch ?? [], scheduled: scheduled ?? [], people: people ?? [],
        sentToday: await sentTodayCount(admin), yesThisMonth, nextSlot: nextSendSlot(new Date()).toISOString(),
      });
    }

    if (action === "save_settings") {
      const daily = Math.min(MAX_DAILY_TOTAL, Math.max(1, Math.floor(Number(body.daily_total) || 25)));
      const wave = Math.min(50, Math.max(1, Math.floor(Number(body.wave_size) || 20)));
      const patch: Record<string, unknown> = { daily_total: daily, wave_size: wave, updated_at: new Date().toISOString() };
      if (typeof body.paused === "boolean") { patch.paused = body.paused; if (!body.paused) patch.pause_reason = null; }
      await admin.from("outreach_settings").update(patch).eq("id", 1);
      return json({ ok: true });
    }

    if (action === "save_category") {
      const slug = String(body.slug ?? "");
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (body.daily_share !== undefined) patch.daily_share = Math.min(150, Math.max(0, Math.floor(Number(body.daily_share) || 0)));
      if (typeof body.offer === "string") patch.offer = body.offer.slice(0, 1500);
      if (typeof body.active === "boolean") patch.active = body.active;
      await admin.from("outreach_categories").update(patch).eq("slug", slug);
      return json({ ok: true });
    }

    if (action === "import") {
      const parsed = z.array(Row).max(1000).safeParse(body.rows);
      if (!parsed.success) return json({ error: "Those rows don't look right. Check the file has an email column." }, 400);
      const { data: cats } = await admin.from("outreach_categories").select("slug");
      const valid = new Set((cats ?? []).map((c) => c.slug));
      const fallback = valid.has(body.defaultCategory) ? body.defaultCategory : null;
      const seen = new Set<string>();
      const prepared: Record<string, unknown>[] = [];
      let invalid = 0, noCategory = 0;
      for (const r of parsed.data) {
        const email = normalizeEmail(r.email);
        if (!email || seen.has(email)) { invalid++; continue; }
        const raw = (r.category ?? "").trim().toLowerCase();
        const slug = valid.has(raw) ? raw : CATEGORY_ALIASES[raw] ?? fallback;
        if (!slug) { noCategory++; continue; }
        seen.add(email);
        const followers = Number(String(r.followers ?? "").replace(/[^0-9.]/g, "")) *
          (/k/i.test(String(r.followers ?? "")) ? 1000 : 1);
        prepared.push({
          category_slug: slug, email, contact_name: cleanName(r.contact_name), org_name: r.org_name || null,
          website: r.website || null, instagram: r.instagram ? r.instagram.replace(/^@/, "") : null,
          city: r.city || null, state: r.state || null, followers: Number.isFinite(followers) && followers > 0 ? Math.round(followers) : null,
          personal_detail: r.personal_detail || null, source_url: r.source_url || null, source: "import",
        });
      }
      const emails = prepared.map((p) => p.email as string);
      const existing = new Set<string>();
      for (let i = 0; i < emails.length; i += 200) {
        const { data } = await admin.from("outreach_contacts").select("email").in("email", emails.slice(i, i + 200));
        for (const d of data ?? []) existing.add(String(d.email).toLowerCase());
      }
      const fresh = prepared.filter((p) => !existing.has(p.email as string));
      if (fresh.length) {
        const { error } = await admin.from("outreach_contacts").insert(fresh);
        if (error) throw error;
      }
      return json({ added: fresh.length, alreadyHad: prepared.length - fresh.length, invalid, noCategory });
    }

    if (action === "find_targets") {
      // How many new people each category needs so the next batch is full.
      const s = await settingsOf(admin);
      const { data: cats } = await admin.from("outreach_categories").select("slug, name, daily_share, active").eq("active", true).order("sort");
      const waiting: Record<string, number> = {};
      for (const c of cats ?? []) {
        const { count } = await admin.from("outreach_contacts").select("id", { count: "exact", head: true })
          .eq("category_slug", c.slug).eq("status", "new");
        waiting[c.slug] = count ?? 0;
      }
      const need = findTargets((cats ?? []).map((c) => ({ slug: c.slug, share: c.daily_share })), Math.min(s.daily_total, MAX_DAILY_TOTAL), waiting);
      return json({ need, names: Object.fromEntries((cats ?? []).map((c) => [c.slug, c.name])) });
    }
    if (action === "find_people") {
      const slug = String(body.category ?? "");
      const want = Math.floor(Number(body.count) || FIND_PER_CALL);
      return json(await findPeople(admin, req, slug, want));
    }

    if (action === "prepare") {
      const { count: open } = await admin.from("outreach_contacts").select("id", { count: "exact", head: true })
        .in("status", ["selected", "drafted"]);
      if (open) return json({ ok: true, selected: 0, note: "A batch is already being prepared" });
      const s = await settingsOf(admin);
      const total = Math.min(s.daily_total, MAX_DAILY_TOTAL);
      const { data: cats } = await admin.from("outreach_categories").select("slug, daily_share, active").eq("active", true);
      const shares = [];
      for (const c of cats ?? []) {
        const { count } = await admin.from("outreach_contacts").select("id", { count: "exact", head: true })
          .eq("category_slug", c.slug).eq("status", "new");
        shares.push({ slug: c.slug, share: c.daily_share, available: count ?? 0 });
      }
      const split = splitBatch(shares, total);
      const batchId = crypto.randomUUID();
      let selected = 0;
      for (const [slug, n] of Object.entries(split)) {
        if (!n) continue;
        const { data: ids } = await admin.from("outreach_contacts").select("id").eq("category_slug", slug)
          .eq("status", "new").order("created_at").limit(n);
        const list = (ids ?? []).map((r) => r.id);
        if (list.length) {
          await admin.from("outreach_contacts").update({ status: "selected", batch_id: batchId }).in("id", list).eq("status", "new");
          selected += list.length;
        }
      }
      return json({ ok: true, selected, split });
    }

    if (action === "draft") {
      try {
        return json(await draftChunk(req, admin));
      } catch (e: any) {
        const status = Number(e?.statusCode ?? e?.status ?? 0);
        const msg = status === 402 ? "Out of AI credits — add credits to keep writing emails."
          : status === 429 ? "Too many requests right now — try again in a minute."
          : `Couldn't write emails: ${e instanceof Error ? e.message : String(e)}`;
        console.error("outreach draft failed", status, e);
        return json({ error: msg }, status === 402 || status === 429 ? status : 500);
      }
    }

    if (action === "edit") {
      const subject = String(body.subject ?? "").trim().slice(0, 120);
      const text = String(body.body ?? "").trim().slice(0, 4000);
      if (!subject || !text) return json({ error: "Subject and message can't be empty" }, 400);
      await admin.from("outreach_contacts").update({ subject, body: finalizeBody(text) })
        .eq("id", body.id).in("status", ["drafted", "scheduled", "failed"]);
      return json({ ok: true });
    }

    if (action === "skip") {
      await admin.from("outreach_contacts").update({ status: "skipped" }).eq("id", body.id)
        .in("status", ["new", "selected", "drafted", "scheduled", "failed"]);
      return json({ ok: true });
    }

    if (action === "discard_batch") {
      await admin.from("outreach_contacts").update({ status: "new", batch_id: null, subject: null, body: null })
        .in("status", ["selected", "drafted"]);
      return json({ ok: true });
    }

    if (action === "schedule") {
      const s = await settingsOf(admin);
      const { data: rows } = await admin.from("outreach_contacts").select("id, category_slug").eq("status", "drafted")
        .order("category_slug").order("created_at").limit(MAX_DAILY_TOTAL);
      // Round-robin categories so each wave mixes them.
      const groups = new Map<string, string[]>();
      for (const r of rows ?? []) groups.set(r.category_slug, [...(groups.get(r.category_slug) ?? []), r.id]);
      const order: { id: string }[] = [];
      while ([...groups.values()].some((g) => g.length)) for (const g of groups.values()) if (g.length) order.push({ id: g.shift()! });
      const ids = order.map((o) => o.id);
      const times = waveTimes(new Date(), ids.length, s.wave_size);
      for (let k = 0; k < order.length; k++) {
        await admin.from("outreach_contacts").update({ status: "scheduled", scheduled_for: times[k].toISOString() })
          .eq("id", order[k].id).eq("status", "drafted");
      }
      const first = await sendDue(admin);
      return json({ scheduled: ids.length, firstWave: first });
    }

    if (action === "send_now") {
      // Owner wants the queue out now: everything queued becomes due, then one send pass
      // (still inside US daytime and the daily total).
      await admin.from("outreach_contacts").update({ scheduled_for: new Date().toISOString() }).eq("status", "scheduled");
      return json(await sendDue(admin));
    }
    if (action === "unschedule") {
      await admin.from("outreach_contacts").update({ status: "drafted", scheduled_for: null }).eq("status", "scheduled");
      return json({ ok: true });
    }

    if (action === "retry") {
      await admin.from("outreach_contacts").update({ status: "scheduled", scheduled_for: new Date().toISOString(), last_error: null })
        .eq("id", body.id).eq("status", "failed");
      return json({ ok: true });
    }

    if (action === "mark") {
      const patch: Record<string, unknown> = {};
      if (["yes", "no", null].includes(body.outcome)) patch.outcome = body.outcome;
      if (["replied", "opted_out"].includes(body.status)) {
        patch.status = body.status;
        patch.replied_at = new Date().toISOString();
      }
      await admin.from("outreach_contacts").update(patch).eq("id", body.id);
      return json({ ok: true });
    }

    if (action === "followup_queue") {
      // Write each follow-up (fixed wording, no AI) and queue them in the usual waves.
      const s = await settingsOf(admin);
      const ready = await followupReadyRows(admin);
      const { data: cats } = await admin.from("outreach_categories").select("slug, kind");
      const kindOf = new Map((cats ?? []).map((c) => [c.slug, c.kind]));
      const times = waveTimes(new Date(), ready.length, s.wave_size);
      let queued = 0;
      for (let k = 0; k < ready.length; k++) {
        const r = ready[k];
        const f = followupEmail(r, kindOf.get(r.category_slug) === "creator", r.category_slug);
        const { data: upd } = await admin.from("outreach_contacts").update({
          followup_status: "scheduled", followup_subject: f.subject, followup_body: f.body,
          followup_scheduled_for: times[k].toISOString(), followup_error: null,
        }).eq("id", r.id).eq("status", "sent").is("followup_status", null).select("id");
        queued += upd?.length ?? 0;
      }
      const first = await sendFollowupsDue(admin);
      return json({ queued, ...first });
    }
    if (action === "followup_send_now") {
      await admin.from("outreach_contacts").update({ followup_scheduled_for: new Date().toISOString() }).eq("followup_status", "scheduled");
      return json(await sendFollowupsDue(admin));
    }
    if (action === "followup_cancel") {
      // Back to "ready", so they can be queued again later.
      await admin.from("outreach_contacts").update({ followup_status: null, followup_scheduled_for: null, followup_subject: null, followup_body: null })
        .eq("followup_status", "scheduled");
      return json({ ok: true });
    }

    if (action === "sync") {
      const replies = await syncReplies(admin);
      const follow = await sendFollowupsDue(admin);
      const sent = await sendDue(admin);
      return json({ replies, ...follow, ...sent });
    }

    if (action === "partner_inbox_sync") {
      // Partner refresh must never send scheduled emails, follow-ups or orders.
      const replies = await syncReplies(admin, true);
      return json({ replies, checkedAt: new Date().toISOString() });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("outreach-admin error", action, e);
    return json({ error: e instanceof Error ? e.message : "Something went wrong" }, 500);
  }
});
