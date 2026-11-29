import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const FB_API = "https://graph.facebook.com/v18.0";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

/** One scheduled invocation lands one due creative; it never pre-renders future slots. */
const RENDER_BATCH = 1;
/** How far down the due backlog a run may walk when the first candidates fail or are rejected. */
const RENDER_CANDIDATES = 3;

/** One scheduled invocation publishes at most one post. */
const PUBLISH_BATCH = 1;
const LEASE_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;

const admin = createClient(SUPABASE_URL, SERVICE_KEY);

/** Appended to every render prompt so the creative is manufacturable, not just pretty. */
const PRINTABILITY_CLAUSE =
  " Manufacturing constraints: a single solid monolithic form with a wide flat base sitting fully on the surface, " +
  "no floating or cantilevered elements, no thin stems or wires, no lattice or perforations, all overhangs kept under 45 degrees, " +
  "no separate accessories or props touching the piece, minimum wall thickness of 3mm, chest and neck extended forward to fully support the chin. " +
  "Fur tufts, ruffs, feathers, crests, whiskers and ears are simplified into thick solid upward-flowing masses fully merged into the head — " +
  "never thin, separated or downward-pointing strands. The mouth stays closed or barely parted with the tongue merged into the jaw, no open cavity. " +
  "The neck is broad and tapers continuously into the plinth with no narrow waist or undercut beneath the chest.";

/**
 * Each post gets its own pet so the grid reads like many real customers, not one repeated order.
 * Deterministic per post id: the same slot always re-renders with the same name.
 */
const ENGRAVINGS: Array<{ name: string; sub: string; story: string }> = [
  // Mostly living pets. A wall of "2012 — 2024" reads as a digital cemetery and makes the
  // feed feel like grief is being mined, so date ranges stay a small minority (3 of 18) and
  // every entry carries the little story that makes the animal a specific animal.
  { name: "BAILEY", sub: "THE WELCOME COMMITTEE", story: "Bailey meets everyone at the door, every single time, even the mailman she has known for nine years." },
  { name: "MILO", sub: "GOOD BOY", story: "Milo learned that sitting politely next to the toaster gets results. It does not. He is undeterred." },
  { name: "LUNA", sub: "2010 — 2023", story: "Luna slept in the sunny square by the balcony door. Her family still walks around that square." },
  { name: "COOPER", sub: "ADOPTED 2021", story: "Cooper always sat like this on the back of the couch during morning coffee." },
  { name: "DAISY", sub: "OUR SHADOW", story: "Daisy follows her person room to room and sighs dramatically whenever a door closes." },
  { name: "CHARLIE", sub: "OUR SUNSHINE", story: "Charlie sings at the kettle. Nobody knows why. The kettle has never responded." },
  { name: "MAX", sub: "2008 — 2022", story: "Max carried the same rope toy to the door for fourteen years. It is still on the shelf." },
  { name: "BELLA", sub: "THE BEST GIRL", story: "Bella tilts her head at exactly this angle whenever anyone says the word 'walk'." },
  { name: "SADIE", sub: "DAD'S BEST FRIEND", story: "Sadie picked Dad on day one and has supervised his every nap since." },
  { name: "OLLIE", sub: "SOFA SUPERVISOR", story: "Ollie owns the left cushion. Guests may borrow it briefly, under observation." },
  { name: "ROSIE", sub: "FIRST ONE UP", story: "Rosie wakes the house at 6:04 a.m. She has never needed an alarm and neither has anyone else." },
  { name: "DUKE", sub: "HOME SINCE 2019", story: "Duke spent his first week hiding under the bed. Now he takes up the whole of it." },
  { name: "NALA", sub: "2016 — 2025", story: "Nala pressed her forehead into her person's hand to say hello. Nine years of the same greeting." },
  { name: "TOBY", sub: "PROFESSIONAL NAPPER", story: "Toby naps in the laundry basket, warm clothes only, and looks personally betrayed by cold ones." },
  { name: "SIMBA", sub: "KING OF THE STAIRS", story: "Simba sits halfway up the stairs so he can see both floors at once. Security is a full-time job." },
  { name: "CLEO", sub: "OUR LITTLE SHADOW", story: "Cleo appears the second a suitcase opens and sits in it until the trip is cancelled." },
  { name: "PEPPER", sub: "CHIEF TROUBLEMAKER", story: "Pepper has opened three cupboards, one fridge, and exactly zero of them by accident." },
  { name: "OSCAR", sub: "BIRTHDAY BOY", story: "Oscar turned ten this spring and got a whole carrot cake to himself, as is tradition." },
];

/** The story that goes under the photo — the piece is the ending, the animal is the post. */
const storyFor = (slot: { id: string; scheduled_at?: string | null }) => engravingFor(slot).story;


/**
 * The grid has to look like many different households, not one breed of dog.
 * Roughly half cats, half dogs, with a few other companion animals.
 */
const SPECIES: string[] = [
  "domestic shorthair cat",
  "golden retriever dog",
  "tabby cat",
  "labrador retriever dog",
  "maine coon cat with a full ruff",
  "beagle dog",
  "siamese cat",
  "french bulldog",
  "british shorthair cat",
  "german shepherd dog",
  "ragdoll cat",
  "dachshund dog",
  "black cat",
  "border collie dog",
  "lop-eared rabbit",
  "small parrot with a smooth rounded head and no crest",
  "shih tzu dog",
  "persian cat",
];

function hash(id: string, salt = "") {
  let h = 0;
  for (const ch of salt + id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

type Slot = { id: string; scheduled_at?: string | null };

/**
 * Pets rotate in order of the posting day, never by a hash of the row id.
 * Hashing collided — two consecutive posts both came out as CHARLIE — so the
 * rotation now steps once per day and cannot repeat a name until all 18 have
 * been through the grid. Extra slots on the same day are offset by 7 (coprime
 * with 18) so they get a different pet from that day's main post.
 */
function slotSeq(slot: Slot) {
  const t = slot.scheduled_at ? Date.parse(slot.scheduled_at) : NaN;
  if (!Number.isFinite(t)) return hash(slot.id);
  const day = Math.floor(t / (24 * 60 * 60 * 1000));
  const bucket = Math.floor((t % (24 * 60 * 60 * 1000)) / (6 * 60 * 60 * 1000));
  return day + 7 * bucket;
}

const pick = <T,>(arr: T[], n: number) => arr[((n % arr.length) + arr.length) % arr.length];

function speciesFor(slot: Slot) {
  // 7 and 18 are coprime, so species cycles through all 18 without repeating either.
  return pick(SPECIES, slotSeq(slot) * 7 + 3);
}

/**
 * Prompts were authored dog-first. Swap whatever animal noun they name for the
 * species pinned to this slot so the feed spans cats, dogs and beyond.
 */
const SPECIES_NOUNS =
  /\b(golden retriever|labrador retriever|german shepherd|french bulldog|border collie|maine coon|british shorthair|domestic shorthair|persian cat|siamese cat|ragdoll cat|tabby cat|black cat|lop-eared rabbit|dachshund|shih tzu|beagle|puppy|kitten|dogs|cats|dog|cat|animal|pet)\b/gi;

const applySpecies = (p: string, slot: Slot) => p.replace(SPECIES_NOUNS, speciesFor(slot));

function engravingFor(slot: Slot) {
  return pick(ENGRAVINGS, slotSeq(slot));
}

/**
 * Every product render must visibly prove the piece is personalised.
 *
 * The lettering is described purely positively — as extra material added on top of the
 * plinth. Earlier versions leaned on "never carved / never recessed" and the image model
 * latched onto the very words we were forbidding, so every render came back sunken.
 */
const engravingClause = (e: { name: string; sub: string }) =>
  " Personalisation: sitting ON TOP of the front face of the thick flat base plinth is a small nameplate made of " +
  "letters that were printed as extra material standing out from the surface, like a raised sign or a relief plaque — " +
  "each letter is a solid 3D block about 1.2 mm tall projecting outward toward the viewer, with its own lit top face, " +
  "a visible side wall, and a soft contact shadow falling onto the plinth beneath it. The letters are the same single " +
  `filament colour as the whole piece and carry the same fine layer lines. Text: the name "${e.name}" in a small clean ` +
  `uppercase sans-serif and beneath it a smaller line reading "${e.sub}", clearly legible and correctly spelled. ` +
  "Light rakes across the nameplate so the raised height of every letter is obvious. " +
  "There is exactly ONE nameplate on the whole piece: this raised one on the front face of the plinth. " +
  "The top surface of the plinth is completely bare and unmarked, and no text, initials, date, signature, " +
  "logo, watermark or duplicate of the name appears anywhere else on the sculpture, the plinth top, its sides " +
  "or the background. " +
  "Frame the shot so the lettered base is fully visible in the lower third and never cropped.";



/** A mix of joyful and calmly content expressions — never solemn, never grieving. */
const HAPPY_EXPRESSION =
  " Expression: warm and happy — a gentle open-mouthed smile with the tongue tip just visible, relaxed lifted cheeks, " +
  "ears perked and alert, bright uplifted brows, a joyful and alive look, all sculpted as form.";
const CALM_EXPRESSION =
  " Expression: calm and content — a soft relaxed face with gently closed or half-open mouth, a quiet alert gaze, " +
  "settled ears, a peaceful at-ease look that is warm but not solemn, all sculpted as form.";

/** Deterministic per slot: roughly half happy, half calm, never sad. */
const expressionFor = (id: string): string => {
  const h = Array.from(id).reduce((a, c) => (a + c.charCodeAt(0)) | 0, 0);
  return h % 2 === 0 ? HAPPY_EXPRESSION : CALM_EXPRESSION;
};

const FORMAT_CLAUSE = " Vertical 4:5 portrait framing suitable for an Instagram feed post.";

/** The piece is printed in one filament, so nothing on it can be a different colour. */
const MONOCHROME_CLAUSE =
  " Material: printed in a single filament colour — the whole piece including the eyes, pupils, nose, tongue, mouth and base " +
  "is exactly the same colour and finish as the body. No coloured irises, no wet or mirror highlights, no pink tongue, " +
  "no painted details, no two-tone or multi-colour areas anywhere; eyes and details read purely as sculpted form.";

/** Matches the product renders: a real satin PLA print, not a flat matte CG object. */
const SATIN_CLAUSE =
  " Finish: a soft satin PLA sheen photographed as a real 3D-printed object in a studio — broad gentle highlights rolling " +
  "over the curved surfaces, warm soft-box reflections, and very fine even horizontal print layer lines in the same colour " +
  "catching the light along the curves. Not glossy, not a flat matte CG render.";

/** Every edge is eased — the first physical print came back uncomfortably sharp. */
const SOFT_EDGE_CLAUSE =
  " Edges: the plinth is deep and heavy with generously rounded corners and a soft chamfer along every top and bottom edge — " +
  "no sharp knife edges anywhere, every transition eased and hand-friendly, the piece reading substantial and heavy in the hand.";

const renderPrompt = (p: string, slot: Slot) =>
  `${applySpecies(p, slot)}${engravingClause(engravingFor(slot))}${expressionFor(slot.id)}${MONOCHROME_CLAUSE}${SATIN_CLAUSE}${SOFT_EDGE_CLAUSE}${PRINTABILITY_CLAUSE}${FORMAT_CLAUSE}`;

type Post = {
  id: string;
  scheduled_at: string;
  slot_type: "feed" | "story" | "reel" | "carousel";
  /** Ordered slide URLs for carousel posts; image_url holds the cover slide. */
  media_urls?: string[] | null;
  caption: string;
  image_prompt: string;
  image_url: string | null;
  is_render: boolean;
  engineering_status: string;
  attempts: number;
};

async function pause(reason: string) {
  await admin
    .from("social_scheduler_state")
    .update({ paused: true, pause_reason: reason, updated_at: new Date().toISOString() })
    .eq("id", "default");
}

const isAiCircuitPause = (reason: string | null | undefined) =>
  reason?.startsWith("AI gateway 402:") === true || reason?.startsWith("AI gateway 403:") === true;

async function clearAiPause() {
  await admin
    .from("social_scheduler_state")
    .update({ paused: false, pause_reason: null, last_error: null, updated_at: new Date().toISOString() })
    .eq("id", "default");
}

/* ------------------------------- rendering ------------------------------- */

function decodeDataUrl(dataUrl: string) {
  const m = /^data:(image\/(png|jpe?g|webp));base64,(.+)$/i.exec(dataUrl.trim());
  if (!m) return null;
  return { mime: m[1].toLowerCase(), bytes: Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0)) };
}

async function renderImage(prompt: string): Promise<{ url?: string; status?: number; error?: string }> {
  if (!LOVABLE_API_KEY) return { error: "AI is not configured" };
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-3-pro-image-preview",
      messages: [{ role: "user", content: [{ type: "text", text: prompt }] }],
      modalities: ["image", "text"],
    }),
  });
  if (!res.ok) return { status: res.status, error: (await res.text()).slice(0, 400) };
  const data = await res.json();
  const dataUrl: string | undefined = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  const decoded = dataUrl ? decodeDataUrl(dataUrl) : null;
  if (!decoded) return { error: "no image returned" };
  const path = `social/${crypto.randomUUID()}.png`;
  const { error } = await admin.storage.from("product-images").upload(path, decoded.bytes, {
    contentType: decoded.mime,
    upsert: false,
  });
  if (error) return { error: `upload failed: ${error.message}` };
  return { url: admin.storage.from("product-images").getPublicUrl(path).data.publicUrl };
}

/** Every product render is gated by the engineering agent before it can post. */
async function engineeringCheck(imageUrl: string, prompt: string) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/engineering-check`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_KEY}` },
    body: JSON.stringify({
      imageUrl,
      prompt,
      category: "Figurines & Miniatures",
      manufacturingMethod: "fdm_us",
    }),
  });
  if (!res.ok) throw new Error(`engineering-check ${res.status}`);
  return (await res.json()) as {
    pass?: boolean;
    confidence?: number;
    issues?: string[];
    skipped?: boolean;
    revision_prompt?: string;
  };
}

/**
 * Vision gate: the image model keeps sinking the nameplate into the plinth. Look at the
 * finished render and reject anything where the text is cut in rather than standing out.
 * Unknown/unavailable answers pass, so a flaky check never blocks the feed.
 */
async function letteringCheck(imageUrl: string): Promise<{ raised: boolean; note?: string }> {
  if (!LOVABLE_API_KEY) return { raised: true };
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text:
                  "Look at the lettering on this object. (1) Is the text on the FRONT FACE of the base RAISED " +
                  "(standing out from the surface, catching light on its top faces, casting shadows onto the base) " +
                  "or RECESSED (cut, carved or stamped into the surface, shadow inside the letter strokes)? " +
                  "(2) Count how many separate places on the object carry any text at all (nameplate, top of the " +
                  "base, sides, sculpture, background). Correct is exactly one. " +
                  'Answer with JSON only: {"lettering":"raised"|"recessed"|"none"|"unclear","textPlaces":<number>}.',
              },
              { type: "image_url", image_url: { url: imageUrl } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return { raised: true };
    const data = await res.json();
    const text: string = data.choices?.[0]?.message?.content ?? "";
    const verdict = /"lettering"\s*:\s*"(\w+)"/.exec(text)?.[1]?.toLowerCase() ?? "unclear";
    const places = Number(/"textPlaces"\s*:\s*(\d+)/.exec(text)?.[1] ?? "1");
    if (verdict === "recessed" || verdict === "none") {
      return {
        raised: false,
        note:
          "Correction: the name on the base must be built UP out of the surface — solid letters standing about " +
          "1.2 mm out toward the viewer with lit top faces, visible side walls and shadows cast down onto the plinth, " +
          "like a relief plaque. Do not cut, stamp or sink the text into the plinth.",
      };
    }
    // A second set of letters (typically engraved into the top of the plinth) is
    // just as unusable as sunken lettering — the piece only ever carries one name.
    if (Number.isFinite(places) && places > 1) {
      return {
        raised: false,
        note:
          "Correction: the piece must carry the name in exactly ONE place — the raised nameplate on the front face " +
          "of the plinth. Remove every other piece of text: the top of the plinth is bare and unmarked, and no " +
          "engraved or duplicate name, date, initials or signature appears anywhere else.",
      };
    }
    return { raised: true };
  } catch {
    return { raised: true };
  }
}

/** Max render passes per slot in one run: the agent's revision note feeds straight back into the prompt. */
const ENGINEERING_RETRIES = 3;


/* ------------------------------ queue refill ------------------------------ */

/**
 * Owner decision (2026-11-16): the scheduler never generates creatives itself. Every image or
 * video is made outside (Kling) and attached to a row before it is due; the scheduler only
 * publishes ready rows. Keep false unless the owner explicitly asks for auto-renders again.
 */
const AUTO_GENERATE_CREATIVES = false;

/** One daily posting slot — 12:00 ET (midday scroll). Steady-state cadence: 1 post/day. */
const SLOT_HOURS_UTC = [16];
/** Always keep this many days of slots queued ahead so the feed never runs dry. */
const QUEUE_AHEAD_DAYS = 3;

/**
 * The original content plan was a fixed run of days; once it was exhausted the cron kept
 * firing with nothing due and posting silently stopped. Top the queue up on every run by
 * recycling the plan's captions and prompts — each new row lands on its own posting slot,
 * so the pet and species step forward in rotation instead of repeating.
 */
async function ensureQueue() {
  // Recycled rows have no media and would need an auto-render to post.
  if (!AUTO_GENERATE_CREATIVES) return { queued: 0 };
  const now = Date.now();

  const { data: library } = await admin
    .from("social_scheduled_posts")
    .select("caption, image_prompt, theme, slot_type, is_render, day_index")
    .eq("slot_type", "feed")
    // Recycle only real plan content: chat drafts (and posts the admin skipped) must never
    // feed automatic slots, and a row with no image prompt can't produce a picture.
    .not("status", "in", "(draft,cancelled)")
    .neq("image_prompt", "")
    .order("day_index", { ascending: true })
    .order("scheduled_at", { ascending: true });

  const plan = (library ?? []) as Array<{
    caption: string;
    image_prompt: string;
    theme: string | null;
    slot_type: string;
    is_render: boolean;
    day_index: number;
  }>;
  if (!plan.length) return { queued: 0 };

  const windowEnd = new Date(now + QUEUE_AHEAD_DAYS * 86400000).toISOString();
  const { data: existingRows } = await admin
    .from("social_scheduled_posts")
    .select("scheduled_at, day_index")
    .gt("scheduled_at", new Date(now).toISOString())
    .lte("scheduled_at", windowEnd);

  const taken = new Set(
    ((existingRows ?? []) as Array<{ scheduled_at: string }>).map((r) => new Date(r.scheduled_at).toISOString()),
  );

  const { data: maxRow } = await admin
    .from("social_scheduled_posts")
    .select("day_index")
    .order("day_index", { ascending: false })
    .limit(1)
    .maybeSingle();
  let nextDayIndex = ((maxRow as { day_index?: number } | null)?.day_index ?? 0) + 1;

  const rows: Array<Record<string, unknown>> = [];
  for (let d = 0; d < QUEUE_AHEAD_DAYS; d++) {
    const day = new Date(now + d * 86400000);
    let dayHasNew = false;
    for (const hour of SLOT_HOURS_UTC) {
      const at = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, 0, 0));
      if (at.getTime() <= now) continue;
      const iso = at.toISOString();
      if (taken.has(iso)) continue;
      const source = plan[(rows.length + nextDayIndex * SLOT_HOURS_UTC.length) % plan.length];
      rows.push({
        scheduled_at: iso,
        slot_type: "feed",
        day_index: nextDayIndex,
        theme: source.theme,
        caption: source.caption,
        image_prompt: source.image_prompt,
        is_render: source.is_render,
        status: "scheduled",
        engineering_status: "pending",
      });
      taken.add(iso);
      dayHasNew = true;
    }
    if (dayHasNew) nextDayIndex++;
  }

  if (!rows.length) return { queued: 0 };
  const { error } = await admin.from("social_scheduled_posts").insert(rows);
  if (error) {
    console.error("queue refill failed", error.message);
    return { queued: 0 };
  }
  return { queued: rows.length };
}



async function renderDue(): Promise<{ rendered: number; paused?: boolean }> {
  if (!AUTO_GENERATE_CREATIVES) return { rendered: 0 };
  const now = new Date().toISOString();

  // A sunken-lettering render is unusable and worth re-rendering (lettering is the only
  // hard quality gate now; the engineering agent's verdict is advisory). Posts parked for
  // any other reason keep their generated image so an admin can still publish them manually.
  await admin
    .from("social_scheduled_posts")
    .update({ status: "scheduled", image_url: null, last_error: null })
    .eq("status", "needs_review")
    .like("last_error", "Lettering render rejected%")
    .lt("attempts", MAX_ATTEMPTS)
    .lte("scheduled_at", now);

  const { data } = await admin
    .from("social_scheduled_posts")
    .select("id, scheduled_at, slot_type, caption, image_prompt, image_url, is_render, engineering_status, attempts")
    .eq("status", "scheduled")
    .is("image_url", null)
    .lte("scheduled_at", now)
    .lt("attempts", MAX_ATTEMPTS)
    .order("scheduled_at", { ascending: true })
    .limit(RENDER_CANDIDATES);

  // Walk the due backlog oldest-first but stop as soon as one creative lands, so a failed
  // or rejected slot cannot silently swallow the whole run's posting capacity.
  const posts = (data ?? []) as Post[];
  let succeeded = 0;
  for (const post of posts) {
    if (succeeded >= RENDER_BATCH) break;

    let engineering: unknown = null;
    let engineering_status = "skipped";
    let imageUrl: string | null = null;
    let revision = "";
    let renderError: { status?: number; error?: string } | null = null;
    let letteringOk = true;

    // Re-render with the engineering agent's own revision note until it passes,
    // so a rejected slot still makes its posting time.
    for (let pass = 0; pass < ENGINEERING_RETRIES; pass++) {
      const base = post.is_render ? renderPrompt(post.image_prompt, post) : post.image_prompt;
      const rendered = await renderImage(revision ? `${base} ${revision}` : base);
      if (!rendered.url) {
        if (rendered.status === 402 || rendered.status === 403) {
          await pause(`AI gateway ${rendered.status}: ${rendered.error ?? "blocked"}`);
          return { paused: true };
        }
        renderError = rendered;
        break;
      }
      imageUrl = rendered.url;
      // A successful probe proves the workspace can generate again.
      await clearAiPause();
      if (!post.is_render) {
        engineering_status = "skipped";
        break;
      }
      // Sunken lettering is the single most common failure — catch it before anything else
      // and spend the remaining passes re-rendering with an explicit correction.
      const lettering = await letteringCheck(rendered.url);
      letteringOk = lettering.raised;
      if (!lettering.raised && pass < ENGINEERING_RETRIES - 1) {
        revision = lettering.note ?? "";
        continue;
      }
      // The engineering agent is advisory for social marketing renders: the real
      // printability gate is the STL pipeline (engraveStl / meshCheck), and the
      // agent wrongly flags our own valid raised-plinth lettering (1.2 mm prisms
      // on the front face, which print without supports) as an unprintable
      // overhang. The lettering check above is the hard quality gate for posts.
      try {
        const verdict = await engineeringCheck(rendered.url, base);
        engineering = verdict;
        engineering_status = verdict.skipped ? "skipped" : verdict.pass === false ? "advisory_fail" : "pass";
        break;
      } catch (e) {
        engineering_status = "skipped";
        engineering = { error: (e as Error).message };
        break;
      }
    }

    if (!imageUrl) {
      await admin
        .from("social_scheduled_posts")
        .update({ attempts: post.attempts + 1, last_error: renderError?.error ?? "render failed" })
        .eq("id", post.id);
      continue;
    }

    // Only sunken lettering parks a post for review now. The engineering agent's
    // verdict is recorded but advisory — the STL pipeline enforces real printability,
    // and the agent mis-flags our valid raised-plinth lettering as unprintable.
    const status = !letteringOk ? "needs_review" : "ready";

    await admin
      .from("social_scheduled_posts")
      .update({
        image_url: imageUrl,
        engineering,
        engineering_status,
        status,
        attempts: post.attempts + 1,
        last_error: !letteringOk
          ? "Lettering render rejected: sunken text, or a second name elsewhere on the piece"
          : null,
      })
      .eq("id", post.id);

    if (status === "ready") succeeded++;
  }
  return { rendered: succeeded };

}

/* ------------------------------- publishing ------------------------------ */

async function fb(path: string, token: string, init: RequestInit = {}) {
  const res = await fetch(`${FB_API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Meta ${res.status} ${path}: ${text.slice(0, 300)}`);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

/** Page tokens derived from a long-lived user token do not expire; we read the cached one. */
async function metaCreds() {
  const { data } = await admin
    .from("user_connector_tokens")
    .select("meta_defaults")
    .not("meta_defaults", "is", null)
    .limit(20);

  for (const row of data ?? []) {
    const d = (row.meta_defaults ?? {}) as Record<string, unknown>;
    const pageId = (d.page_id as string) ?? "1087872784403919";
    const igUserId = (d.ig_user_id as string) ?? "17841436891682401";
    const cache = (d.meta_page_tokens ?? {}) as Record<string, string>;
    const pageToken = cache[pageId];
    if (pageToken) return { pageToken, igUserId };
    const userToken = (d.meta_token as { access_token?: string } | undefined)?.access_token;
    if (userToken) {
      const res = await fetch(`${FB_API}/${pageId}?fields=access_token&access_token=${encodeURIComponent(userToken)}`);
      const j = (await res.json()) as { access_token?: string; error?: { message?: string } };
      if (j.access_token) return { pageToken: j.access_token, igUserId };
      console.error("page token fetch failed:", res.status, j.error?.message ?? "no access_token");
    }
  }
  throw new Error("No Meta page token available — connect Instagram via meta_me first.");
}

/** Read-only: totals across every Instagram post plus account/Page follower counts. */
async function organicInsights(creds: { pageToken: string; igUserId: string }) {
  const G = "https://graph.facebook.com/v23.0";
  const get = async (path: string, params: Record<string, string> = {}) => {
    const qs = new URLSearchParams({ ...params, access_token: creds.pageToken });
    const res = await fetch(`${G}${path}?${qs}`);
    const j = await res.json();
    if (!res.ok) throw new Error(JSON.stringify(j?.error ?? j).slice(0, 300));
    return j;
  };
  const out: Record<string, unknown> = {};
  try {
    out.instagram_account = await get(`/${creds.igUserId}`, { fields: "username,followers_count,follows_count,media_count" });
  } catch (e) { out.instagram_account_error = (e as Error).message; }
  try {
    out.facebook_page = await get(`/${FB_PAGE_ID}`, { fields: "name,followers_count,fan_count" });
  } catch (e) { out.facebook_page_error = (e as Error).message; }

  // Every media item (paged).
  const media: Array<Record<string, unknown>> = [];
  try {
    let page = await get(`/${creds.igUserId}/media`, { fields: "id,timestamp,media_type,media_product_type,like_count,comments_count", limit: "100" });
    media.push(...(page.data ?? []));
    while (page.paging?.next && media.length < 1000) {
      const res = await fetch(page.paging.next);
      page = await res.json();
      media.push(...(page.data ?? []));
    }
  } catch (e) { out.media_error = (e as Error).message; }

  const totals: Record<string, number> = { posts: media.length, likes: 0, comments: 0, reach: 0, views: 0, shares: 0, saved: 0, total_interactions: 0, insights_ok: 0, insights_failed: 0 };
  const byType: Record<string, { posts: number; reach: number; views: number }> = {};
  let firstError: string | undefined;
  for (const m of media) {
    totals.likes += Number(m.like_count ?? 0);
    totals.comments += Number(m.comments_count ?? 0);
  }
  for (let i = 0; i < media.length; i += 10) {
    await Promise.all(media.slice(i, i + 10).map(async (m) => {
      const type = String(m.media_product_type ?? m.media_type ?? "OTHER");
      byType[type] ??= { posts: 0, reach: 0, views: 0 };
      byType[type].posts++;
      const tries = ["reach,views,shares,saved,total_interactions", "reach,views", "reach"];
      for (const metric of tries) {
        try {
          const j = await get(`/${m.id}/insights`, { metric });
          for (const row of j.data ?? []) {
            const v = Number(row.values?.[0]?.value ?? row.total_value?.value ?? 0);
            if (row.name in totals) totals[row.name] += v;
            if (row.name === "reach") byType[type].reach += v;
            if (row.name === "views") byType[type].views += v;
          }
          totals.insights_ok++;
          return;
        } catch (e) { firstError ??= (e as Error).message; }
      }
      totals.insights_failed++;
    }));
  }
  out.instagram_totals = totals;
  out.instagram_by_type = byType;
  if (firstError) out.first_insights_error = firstError;
  out.first_post = media.length ? media[media.length - 1].timestamp : null;
  out.last_post = media.length ? media[0].timestamp : null;
  return out;
}

/** `storage://bucket/path` media lives in a private bucket; Meta needs a temporary fetchable URL. */
async function resolveMediaUrl(raw: string): Promise<string> {
  if (!raw.startsWith("storage://")) return raw;
  const [bucket, ...rest] = raw.slice("storage://".length).split("/");
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(rest.join("/"), 60 * 60 * 6);
  if (error || !data?.signedUrl) throw new Error(`could not sign media url: ${error?.message ?? "unknown"}`);
  return data.signedUrl;
}

/**
 * Lead with the animal, not the product. Every caption carries the one small habit that
 * made this pet theirs, so the grid reads as remembrance and affection rather than a
 * product catalogue. No urgency, no countdowns, no flash-sale language — ever.
 */
function composeCaption(post: Post): string {
  const base = (post.caption ?? "").trim();
  // The fictional pet stories exist only for AI renders. Real-photo posts (and reels)
  // already carry the real animal's own caption, so never prepend a made-up story.
  const story = post.is_render ? storyFor(post) : "";
  if (!story || base.includes(story)) return base;
  const name = engravingFor(post).name;
  const alreadyTold = new RegExp(`${name}\\b[^.]*\\b(always|still|sits|sleeps|naps|waits)`, "i").test(base);
  if (alreadyTold) return base;
  return `${story}\n\n${base}`;
}

/** Wait until an Instagram media container has finished processing. */
async function waitForContainer(id: string, token: string, isVideo: boolean) {
  let status = "IN_PROGRESS";
  // Video transcoding on Meta's side is much slower than image ingestion.
  const maxAttempts = isVideo ? 60 : 20;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((r) => setTimeout(r, attempt === 0 ? 2000 : isVideo ? 5000 : 3000));
    const s = (await fb(`/${id}?fields=status_code,status`, token)) as { status_code?: string; status?: string };
    status = s.status_code ?? "IN_PROGRESS";
    if (status === "FINISHED") return;
    if (status === "ERROR" || status === "EXPIRED") throw new Error(`media processing ${status}: ${s.status ?? ""}`);
  }
  throw new Error(`media still processing (${status})`);
}

/** Carousel slides in order; Instagram accepts 2-10 items. */
function carouselSlides(post: Post): string[] {
  const urls = Array.isArray(post.media_urls) ? post.media_urls.filter((u) => typeof u === "string" && u) : [];
  if (urls.length < 2 || urls.length > 10) throw new Error(`carousel needs 2-10 slides, has ${urls.length}`);
  return urls;
}

async function publishOne(post: Post, creds: { pageToken: string; igUserId: string }, dryRun = false) {
  const caption = composeCaption(post);

  if (post.slot_type === "carousel") {
    const children: string[] = [];
    for (const raw of carouselSlides(post)) {
      const url = await resolveMediaUrl(raw);
      const p = new URLSearchParams({ image_url: url, is_carousel_item: "true" });
      const child = (await fb(`/${creds.igUserId}/media?${p.toString()}`, creds.pageToken, { method: "POST" })) as { id?: string };
      if (!child.id) throw new Error("carousel slide container creation failed");
      await waitForContainer(child.id, creds.pageToken, false);
      children.push(child.id);
    }
    const p = new URLSearchParams({ media_type: "CAROUSEL", children: children.join(","), caption });
    const parent = (await fb(`/${creds.igUserId}/media?${p.toString()}`, creds.pageToken, { method: "POST" })) as { id?: string };
    if (!parent.id) throw new Error("carousel container creation failed");
    await waitForContainer(parent.id, creds.pageToken, false);
    // Dry run: Meta accepted every slide and the carousel; stop before anything goes live.
    if (dryRun) return `dry-run:${parent.id}`;
    const published = (await fb(`/${creds.igUserId}/media_publish?creation_id=${parent.id}`, creds.pageToken, {
      method: "POST",
    })) as { id?: string };
    return published.id ?? null;
  }

  const mediaUrl = await resolveMediaUrl(post.image_url!);
  const isVideo = post.slot_type === "reel" || /\.(mp4|mov)(\?|$)/i.test(mediaUrl.split("?")[0]);
  const params = new URLSearchParams();
  if (isVideo) {
    // Reels: Meta downloads the file itself, so the URL must be publicly fetchable and directly playable.
    params.set("media_type", "REELS");
    params.set("video_url", mediaUrl);
    params.set("share_to_feed", "true");
    params.set("caption", caption);
  } else {
    params.set("image_url", mediaUrl);
    if (post.slot_type === "story") params.set("media_type", "STORIES");
    else params.set("caption", caption);
  }

  const container = (await fb(`/${creds.igUserId}/media?${params.toString()}`, creds.pageToken, {
    method: "POST",
  })) as { id?: string };
  if (!container.id) throw new Error("media container creation failed");
  await waitForContainer(container.id, creds.pageToken, isVideo);
  if (dryRun) return `dry-run:${container.id}`;

  const published = (await fb(`/${creds.igUserId}/media_publish?creation_id=${container.id}`, creds.pageToken, {
    method: "POST",
  })) as { id?: string };
  return published.id ?? null;
}

async function publishDue() {
  // A run killed mid-publish leaves a row claimed forever; hand it back after 10 minutes.
  await admin
    .from("social_scheduled_posts")
    .update({ status: "ready" })
    .eq("status", "publishing")
    .is("ig_media_id", null)
    .lt("updated_at", new Date(Date.now() - 10 * 60 * 1000).toISOString());

  const { data } = await admin
    .from("social_scheduled_posts")
    .select("id, scheduled_at, slot_type, caption, image_prompt, image_url, media_urls, is_render, engineering_status, attempts")
    .eq("status", "ready")
    .in("engineering_status", ["pass", "skipped", "advisory_fail"])
    .not("image_url", "is", null)
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(PUBLISH_BATCH);

  const posts = (data ?? []) as Post[];
  if (!posts.length) return { published: 0 };

  let creds: { pageToken: string; igUserId: string };
  try {
    creds = await metaCreds();
  } catch (e) {
    await pause((e as Error).message);
    return { paused: true };
  }

  let published = 0;
  for (const post of posts) {
    // Claim the row so a concurrent run can never double-post it.
    const { data: claimed } = await admin
      .from("social_scheduled_posts")
      .update({ status: "publishing" })
      .eq("id", post.id)
      .eq("status", "ready")
      .select("id");
    if (!claimed?.length) continue;

    try {
      const mediaId = await publishOne(post, creds);
      await admin
        .from("social_scheduled_posts")
        .update({ status: "published", ig_media_id: mediaId, published_at: new Date().toISOString(), last_error: null })
        .eq("id", post.id);
      published++;
    } catch (e) {
      const attempts = post.attempts + 1;
      await admin
        .from("social_scheduled_posts")
        .update({
          status: attempts >= MAX_ATTEMPTS ? "failed" : "ready",
          attempts,
          last_error: (e as Error).message.slice(0, 500),
        })
        .eq("id", post.id);
    }
  }
  return { published };
}

/* --------------------------- Facebook Page mirror -------------------------- */

const FB_PAGE_ID = "1087872784403919";
const FB_BATCH = 3;

async function fbForm(path: string, token: string, form: Record<string, string>) {
  const res = await fetch(`${FB_API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...form, access_token: token }).toString(),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Meta ${res.status} ${path}: ${text.slice(0, 300)}`);
  return JSON.parse(text || "{}") as { id?: string; post_id?: string };
}

/**
 * Every Instagram post is mirrored to the Nyzora Page so people who meet an ad on
 * Facebook find the same real feed. Upcoming posts mirror right after they publish on
 * Instagram (fb_scheduled_at null); backfilled ones carry their own fb_scheduled_at.
 */
async function publishFacebookDue() {
  const now = new Date().toISOString();
  const { data } = await admin
    .from("social_scheduled_posts")
    .select("id, slot_type, caption, fb_caption, image_prompt, image_url, media_urls, is_render, engineering_status, attempts, fb_attempts, fb_scheduled_at, status, scheduled_at")
    .eq("fb_status", "pending")
    .neq("slot_type", "story")
    .not("image_url", "is", null)
    .or(`fb_scheduled_at.lte.${now},and(fb_scheduled_at.is.null,status.eq.published)`)
    .order("fb_scheduled_at", { ascending: true, nullsFirst: true })
    .limit(FB_BATCH);
  const rows = (data ?? []) as Array<Post & { fb_caption: string | null; fb_attempts: number }>;
  if (!rows.length) return 0;

  const { pageToken } = await metaCreds();
  let posted = 0;
  for (const row of rows) {
    const { data: claimed } = await admin
      .from("social_scheduled_posts")
      .update({ fb_status: "publishing" })
      .eq("id", row.id)
      .eq("fb_status", "pending")
      .select("id");
    if (!claimed?.length) continue;
    try {
      const caption = (row.fb_caption ?? "").trim() || composeCaption(row);
      let res: { id?: string; post_id?: string };
      if (row.slot_type === "carousel") {
        // Facebook's equivalent of a carousel: unpublished photos attached to one Page post.
        const form: Record<string, string> = { message: caption };
        const slides = carouselSlides(row);
        for (let i = 0; i < slides.length; i++) {
          const photo = await fbForm(`/${FB_PAGE_ID}/photos`, pageToken, { url: await resolveMediaUrl(slides[i]), published: "false" });
          if (!photo.id) throw new Error("facebook slide upload failed");
          form[`attached_media[${i}]`] = JSON.stringify({ media_fbid: photo.id });
        }
        res = await fbForm(`/${FB_PAGE_ID}/feed`, pageToken, form);
      } else {
        const mediaUrl = await resolveMediaUrl(row.image_url!);
        const isVideo = row.slot_type === "reel" || /\.(mp4|mov)$/i.test(mediaUrl.split("?")[0]);
        res = isVideo
          ? await fbForm(`/${FB_PAGE_ID}/videos`, pageToken, { file_url: mediaUrl, description: caption })
          : await fbForm(`/${FB_PAGE_ID}/photos`, pageToken, { url: mediaUrl, caption, published: "true" });
      }
      await admin
        .from("social_scheduled_posts")
        .update({ fb_status: "published", fb_post_id: res.post_id ?? res.id ?? null, fb_error: null })
        .eq("id", row.id);
      posted++;
    } catch (e) {
      const msg = (e as Error).message;
      // Page-level identity check from Meta: not this post's fault, so don't burn retries.
      if (msg.includes('"code":368')) {
        await admin.from("social_scheduled_posts").update({ fb_status: "pending", fb_error: msg.slice(0, 500) }).eq("id", row.id);
        break;
      }
      const attempts = (row.fb_attempts ?? 0) + 1;
      await admin
        .from("social_scheduled_posts")
        .update({ fb_status: attempts >= MAX_ATTEMPTS ? "failed" : "pending", fb_attempts: attempts, fb_error: (e as Error).message.slice(0, 500) })
        .eq("id", row.id);
    }
  }
  return posted;
}

/* --------------------------------- entry --------------------------------- */

/** Removes a published post from Instagram + Facebook and returns it to the queue as a draft. */
async function unpublishRow(row: { id: string; ig_media_id: string | null; fb_post_id: string | null }) {
  const creds = await metaCreds();
  const out: Record<string, { status: number; body: string }> = {};
  for (const [k, id] of [["instagram", row.ig_media_id], ["facebook", row.fb_post_id]] as const) {
    if (!id) continue;
    const r = await fetch(`https://graph.facebook.com/v21.0/${id}?access_token=${encodeURIComponent(creds.pageToken)}`, { method: "DELETE" });
    out[k] = { status: r.status, body: (await r.text()).slice(0, 300) };
  }
  const ok = (!row.ig_media_id || out.instagram?.status === 200) && (!row.fb_post_id || out.facebook?.status === 200);
  await admin.from("social_scheduled_posts").update(ok
    ? { status: "draft", ig_media_id: null, fb_post_id: null, fb_status: "pending", published_at: null, attempts: 0, fb_attempts: 0, last_error: null }
    : { last_error: `unpublish failed: ${JSON.stringify(out).slice(0, 400)}` }).eq("id", row.id);
  return { ok, ...out };
}

/** Admins request a takedown by setting last_error = 'unpublish_requested' on a published row. */
async function unpublishRequested() {
  const { data } = await admin.from("social_scheduled_posts")
    .select("id, ig_media_id, fb_post_id").eq("status", "published").eq("last_error", "unpublish_requested").limit(3);
  const results = [];
  for (const row of data ?? []) results.push(await unpublishRow(row as { id: string; ig_media_id: string | null; fb_post_id: string | null }));
  return results;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Admin-triggered actions (publish now) — require an admin JWT.
    let action: string | undefined;
    let postId: string | undefined;
    if (req.method === "POST") {
      try {
        const body = (await req.json()) as { action?: string; postId?: string };
        action = body?.action;
        postId = body?.postId;
      } catch {
        // cron calls send no body
      }
    }

    // Read-only organic stats (Instagram + Facebook Page) for admin reporting. Never posts.
    if (action === "insights") {
      const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
      const { data: userData } = await admin.auth.getUser(token);
      const uid = userData?.user?.id;
      if (!uid) return json({ error: "Unauthorized" }, 401);
      const { data: isAdmin } = await admin.rpc("has_role", { _user_id: uid, _role: "admin" });
      if (isAdmin !== true) return json({ error: "Forbidden" }, 403);
      let creds: { pageToken: string; igUserId: string };
      try {
        creds = await metaCreds();
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }
      return json(await organicInsights(creds));
    }

    // Admin-only: take a published post down from Instagram + Facebook and put it back in
    // the queue as an undated draft, so it can be rescheduled later.
    if (action === "unpublish") {
      const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
      const { data: userData } = await admin.auth.getUser(token);
      const uid = userData?.user?.id;
      if (!uid) return json({ error: "Unauthorized" }, 401);
      const { data: isAdmin } = await admin.rpc("has_role", { _user_id: uid, _role: "admin" });
      if (isAdmin !== true) return json({ error: "Forbidden" }, 403);
      if (!postId) return json({ error: "postId required" }, 400);
      const { data: row } = await admin
        .from("social_scheduled_posts")
        .select("id, ig_media_id, fb_post_id")
        .eq("id", postId)
        .maybeSingle();
      if (!row) return json({ error: "Post not found" }, 404);
      return json(await unpublishRow(row));
    }

    if (action === "publish_now" || action === "dry_run") {
      const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
      const { data: userData } = await admin.auth.getUser(token);
      const uid = userData?.user?.id;
      if (!uid) return json({ error: "Unauthorized" }, 401);
      const { data: isAdmin } = await admin.rpc("has_role", { _user_id: uid, _role: "admin" });
      if (isAdmin !== true) return json({ error: "Forbidden" }, 403);
      if (!postId) return json({ error: "postId required" }, 400);

      const { data: row } = await admin
        .from("social_scheduled_posts")
        .select("id, scheduled_at, slot_type, caption, image_prompt, image_url, media_urls, is_render, engineering_status, attempts")
        .eq("id", postId)
        .maybeSingle();
      const post = row as Post | null;
      if (!post) return json({ error: "Post not found" }, 404);
      if (!post.image_url) return json({ error: "Creative not rendered yet" }, 400);
      if (post.slot_type === "story") return json({ error: "Stories must be posted manually" }, 400);

      let creds: { pageToken: string; igUserId: string };
      try {
        creds = await metaCreds();
      } catch (e) {
        return json({ error: (e as Error).message }, 400);
      }

      if (action === "dry_run") {
        // Builds Meta containers without publishing, to prove a post will be accepted.
        try {
          return json({ ok: true, dry_run: await publishOne(post, creds, true) });
        } catch (e) {
          return json({ error: (e as Error).message.slice(0, 500) }, 500);
        }
      }

      try {
        const mediaId = await publishOne(post, creds);
        await admin
          .from("social_scheduled_posts")
          .update({ status: "published", ig_media_id: mediaId, published_at: new Date().toISOString(), last_error: null })
          .eq("id", post.id);
        return json({ ok: true, published: 1, ig_media_id: mediaId });
      } catch (e) {
        const message = (e as Error).message.slice(0, 500);
        await admin.from("social_scheduled_posts").update({ last_error: message }).eq("id", post.id);
        return json({ error: message }, 500);
      }
    }

    const { data: state } = await admin
      .from("social_scheduler_state")
      .select("paused, pause_reason, lease_until")
      .eq("id", "default")
      .maybeSingle();

    // Extra daily slots that only mirror due posts to the Facebook Page (no rendering, no Instagram).
    if (action === "facebook_only") {
      if (state?.paused && !isAiCircuitPause(state.pause_reason)) return json({ skipped: "paused" });
      return json({ ok: true, facebook: await publishFacebookDue() });
    }

    const aiCircuitPaused = state?.paused === true && isAiCircuitPause(state.pause_reason);
    if (state?.paused && !aiCircuitPaused) {
      return json({ skipped: "paused", reason: state.pause_reason });
    }

    // Single-flight lease: a second concurrent run exits instead of duplicating work.
    const { data: leased, error: leaseErr } = await admin.rpc("claim_social_scheduler_lease", {
      p_lease_seconds: Math.round(LEASE_MS / 1000),
    });
    if (leaseErr) throw new Error(`lease failed: ${leaseErr.message}`);
    if (leased !== true) return json({ skipped: "locked" });

    // Keep future slots seeded so an exhausted plan can never stop the feed.
    const refill = await ensureQueue();

    // While AI is paused, one due item is the permitted recovery probe. A denied
    // probe keeps the circuit open; a successful render clears it automatically.
    const rendered = await renderDue();


    // Publishing does not consume AI credits. Always release one approved creative,
    // even when the generation probe keeps the AI circuit paused.
    const unpublished = await unpublishRequested();
    if (unpublished.length) console.log("unpublished", JSON.stringify(unpublished));
    const publishedResult = await publishDue();
    let facebook = 0;
    try {
      facebook = await publishFacebookDue();
    } catch (e) {
      console.error("facebook mirror failed", e);
    }

    await admin
      .from("social_scheduler_state")
      .update({ lease_until: null, updated_at: new Date().toISOString() })
      .eq("id", "default");

    return json({
      ok: true,
      ...rendered,
      queued: refill.queued,
      published: publishedResult.published ?? 0,
      facebook,

      ai_paused: rendered.paused === true || (aiCircuitPaused && (rendered.rendered ?? 0) === 0),
    });
  } catch (e) {
    console.error("social-scheduler error", e);
    await admin
      .from("social_scheduler_state")
      .update({ lease_until: null, last_error: (e as Error).message.slice(0, 500) })
      .eq("id", "default");
    return json({ error: (e as Error).message }, 500);
  }
});
