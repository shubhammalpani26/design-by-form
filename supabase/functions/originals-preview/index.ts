import { imageSize, looksLikeMultiPanel, parseQcVerdict, QC_PROMPT } from "../_shared/previewQc.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { PLINTH_SHAPE } from "../_shared/plinthPrompt.ts";
import { nameFromRevision } from "../_shared/revisionName.ts";
import { auPreviewAllowance, hashAuIp, requestIp } from "../_shared/auPreviewUsage.ts";
import { guestPreviewsRemaining, isExistingGuestRevision } from "../_shared/previewRevision.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/** Anonymous visitors get a handful of free renders per day, keyed by IP. */
const FREE_PREVIEWS_PER_DAY = 4;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

async function hashIp(ip: string) {
  const data = new TextEncoder().encode(`nyzora-originals:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function decodeDataUrl(dataUrl: string) {
  const match = /^data:(image\/(png|jpe?g|webp));base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const bytes = Uint8Array.from(atob(match[3]), (c) => c.charCodeAt(0));
  return { mime: match[1].toLowerCase(), bytes };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!LOVABLE_API_KEY) return json({ error: "AI is not configured." }, 500);

    const body = await req.json().catch(() => null);
    if (!body) return json({ error: "Invalid request." }, 400);

    const skuSlug = String(body.skuSlug ?? "").slice(0, 80);
    const prompt = String(body.prompt ?? "").trim().slice(0, 4000);
    const personalization: Record<string, unknown> = (body.personalization && typeof body.personalization === "object")
      ? body.personalization as Record<string, unknown>
      : {};
    const tweak = typeof personalization.tweak === "string"
      ? personalization.tweak.trim().slice(0, 500)
      : "";
    const auChannel = body.channel === "au_keepsake";
    if (auChannel) personalization.flow = "au_keepsake";

    // Only the six colours we actually sell may be saved with a preview.
    // The site picker always sends one of these; anything else is a crafted
    // request and gets rejected rather than stored.
    const ALLOWED_COLOR_LABELS = new Set([
      "Bone White", "Charcoal", "Marble", "Slate Grey", "Sand", "Blush",
    ]);
    if (typeof personalization.colorLabel === "string") {
      const label = personalization.colorLabel.trim();
      if (!ALLOWED_COLOR_LABELS.has(label)) {
        return json({ error: "Please pick one of the six colours shown on the page." }, 400);
      }
      personalization.colorLabel = label;
    }
    // Keep lettering fields bounded so crafted requests can't store essays.
    for (const key of ["heading", "footnote"] as const) {
      if (typeof personalization[key] === "string") {
        personalization[key] = (personalization[key] as string).trim().slice(0, 40);
      }
    }
    // A revision that renames the pet ("Name is Hampton") must also change
    // the stored name — the lettering on the print file is cut from it, and
    // it must match the render the buyer approves.
    const revisedName = nameFromRevision(tweak);
    if (revisedName) {
      personalization.heading = revisedName;
    }
    const sourceImage: string | undefined = typeof body.sourceImage === "string" ? body.sourceImage : undefined;
    if (!skuSlug || !prompt) return json({ error: "Missing details." }, 400);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    // Optional identity — this flow is deliberately open to logged-out buyers.
    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (token) {
      const { data } = await admin.auth.getUser(token);
      userId = data?.user?.id ?? null;
    }

    const ip = requestIp(req);
    const ipHash = auChannel ? await hashAuIp(ip) : await hashIp(ip);

    // Visitors blocked by an admin (e.g. abusive uploads) cannot generate.
    {
      const filters = [`ip_hash.eq.${ipHash}`];
      if (userId) filters.push(`user_id.eq.${userId}`);
      const { data: blocked } = await admin
        .from("blocked_visitors")
        .select("id")
        .or(filters.join(","))
        .limit(1);
      if (blocked && blocked.length > 0) {
        return json({ error: "Previews are unavailable. Please contact contact@nyzora.ai.", code: "BLOCKED" }, 403);
      }
    }

    // Admins render unlimited previews (internal testing, content shoots).
    let unlimited = false;
    let used = 0;
    let guestRevision = false;
    if (userId) {
      const { data: isAdmin } = await admin.rpc("has_role", { _user_id: userId, _role: "admin" });
      unlimited = isAdmin === true;
    }

    if (auChannel) {
      // The AU test has one shared allowance across AI portraits and sculpture
      // previews. This branch is deliberately isolated from the US 2-guest /
      // 4-account rules below.
      const allowance = await auPreviewAllowance(admin, { userId, ipHash });
      unlimited = allowance.unlimited;
      used = allowance.used;
      if (!allowance.allowed) {
        return json({
          error: "You've used today's four design previews. Please come back tomorrow — your approved design is still saved.",
          code: "PREVIEW_LIMIT",
        }, 429);
      }
    } else {
      if (!unlimited && !userId) {
        // A colour change or tweak belongs to an existing render, not a new
        // initial-preview slot. The unguessable preview id alone is not enough:
        // it must belong to this guest network and the same product.
        const revisionOf = typeof body.revisionOf === "string" ? body.revisionOf : "";
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(revisionOf)) {
          const { data: parent } = await admin
            .from("originals_previews")
            .select("sku_slug, ip_hash, user_id, preview_image_url")
            .eq("id", revisionOf)
            .maybeSingle();
          guestRevision = isExistingGuestRevision(parent, skuSlug, ipHash);
        }

        // Guests get 2 initial renders per network per day, then must sign in
        // for a new photo. Revisions of their existing render stay available.
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count: guestCount } = await admin
          .from("originals_previews")
          .select("id", { count: "exact", head: true })
          .eq("ip_hash", ipHash)
          .is("user_id", null)
          // photo_screen is NULL for template pieces (no photo to screen), and
          // `NOT (NULL LIKE 'rejected%')` is NULL in SQL — those rows must still
          // count toward the cap.
          .or("photo_screen.is.null,photo_screen.not.like.rejected%")
          .gte("created_at", since);
        used = guestCount ?? 0;
        if (used >= 2 && !guestRevision) {
          return json({
            error: "Sign in to keep creating previews — it's free and keeps your renders saved.",
            code: "SIGNIN_REQUIRED",
          }, 401);
        }
      }
      if (!unlimited && userId) {
        // Signed-in shoppers: 4 per day per account, regardless of network.
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count } = await admin
          .from("originals_previews")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .or("photo_screen.is.null,photo_screen.not.like.rejected%")
          .gte("created_at", since);
        used = count ?? 0;
        if (used >= FREE_PREVIEWS_PER_DAY) {
          return json({
            error: "You've used your free previews for today. Order a piece to keep going, or come back tomorrow.",
            code: "PREVIEW_LIMIT",
          }, 429);
        }
      }
    }

    // Pets only: screen the photo before spending a render. Reject photos with
    // no animal, and anything explicit. Fails open on classifier errors, but
    // the preview is marked "unscreened" so any order from it is held for review.
    let photoScreen: string | null = null;
    if (sourceImage && decodeDataUrl(sourceImage)) {
      photoScreen = "unscreened";
      try {
        const cls = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
          method: "POST",
          headers: {
            "Lovable-API-Key": LOVABLE_API_KEY,
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
            "X-Lovable-AIG-SDK": "fetch",
          },
          body: JSON.stringify({
            model: "openai/gpt-6-astra",
            stream: true,
            store: false,
            reasoning: { effort: "low" },
            input: [{
              role: "user",
              content: [
                { type: "input_image", image_url: sourceImage.trim() },
                { type: "input_text", text: "Screen this upload. has_pet = a real animal (dog, cat, bird, rabbit, horse, etc.) is clearly visible. explicit = nudity, sexual content or graphic gore." },
              ],
            }],
            text: {
              format: {
                type: "json_schema",
                name: "pet_screen",
                strict: true,
                schema: {
                  type: "object",
                  properties: { has_pet: { type: "boolean" }, explicit: { type: "boolean" } },
                  required: ["has_pet", "explicit"],
                  additionalProperties: false,
                },
              },
            },
          }),
        });
        if (cls.ok && cls.body) {
          let txt = "";
          let buf = "";
          const reader = cls.body.getReader();
          const dec = new TextDecoder();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";
            for (const line of lines) {
              if (!line.startsWith("data:")) continue;
              const d = line.slice(5).trim();
              if (!d || d === "[DONE]") continue;
              try {
                const ev = JSON.parse(d);
                if (ev.type === "response.output_text.delta") txt += ev.delta ?? "";
              } catch { /* ignore partial */ }
            }
          }
          const m = /\{[\s\S]*\}/.exec(txt);
          const verdict = m ? JSON.parse(m[0]) : null;
          if (typeof verdict?.has_pet === "boolean" && typeof verdict?.explicit === "boolean") {
            photoScreen = "passed";
          }
          if (verdict?.explicit === true || verdict?.has_pet === false) {
            // Keep an audit trail: store the photo and a row marked rejected so
            // admins can review what was turned away and why. Rejected rows
            // never count toward preview limits and never get a render.
            const screen = verdict.explicit === true ? "rejected_explicit" : "rejected_no_pet";
            try {
              const decoded = decodeDataUrl(sourceImage!);
              let path: string | null = null;
              if (decoded && decoded.bytes.byteLength <= MAX_UPLOAD_BYTES) {
                const ext = decoded.mime.includes("png") ? "png" : decoded.mime.includes("webp") ? "webp" : "jpg";
                path = `source/${crypto.randomUUID()}.${ext}`;
                const { error: upErr } = await admin.storage.from("originals-uploads").upload(path, decoded.bytes, {
                  contentType: decoded.mime,
                  upsert: false,
                });
                if (upErr) path = null;
              }
              await admin.from("originals_previews").insert({
                user_id: userId,
                ip_hash: ipHash,
                sku_slug: skuSlug,
                personalization,
                source_image_url: path,
                preview_image_url: null,
                photo_screen: screen,
              });
            } catch (e) {
              console.error("rejected-photo audit failed", e);
            }
            if (verdict.explicit === true) {
              return json({ error: "We can't use that photo. Please upload a clear photo of your pet.", code: "PHOTO_REJECTED" }, 400);
            }
            return json({ error: "We couldn't find a pet in that photo. Please upload a clear photo of your pet's face.", code: "NO_PET" }, 400);
          }
        }
      } catch (e) {
        console.error("pet screen failed", e);
      }
    }

    // Upload the buyer's photo so the model can see it (and so we keep a record).
    let sourceUrl: string | null = null;
    let sourceStoragePath: string | null = null;
    if (sourceImage) {
      const decoded = decodeDataUrl(sourceImage);
      if (!decoded) return json({ error: "Please upload a JPG, PNG or WebP photo." }, 400);
      if (decoded.bytes.byteLength > MAX_UPLOAD_BYTES) {
        return json({ error: "That photo is too large — please keep it under 8 MB." }, 400);
      }
      const ext = decoded.mime.includes("png") ? "png" : decoded.mime.includes("webp") ? "webp" : "jpg";
      const path = `source/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await admin.storage.from("originals-uploads").upload(path, decoded.bytes, {
        contentType: decoded.mime,
        upsert: false,
      });
      if (upErr) {
        console.error("source upload failed", upErr);
        return json({ error: "We couldn't read that photo. Try another one." }, 400);
      }
      sourceStoragePath = path;
      // The model receives the bytes inline (private bucket links aren't
      // fetchable by the gateway), so nothing public is ever exposed.
      sourceUrl = sourceImage.trim();
    }

    // Server-side product truth wins over any stale browser prompt. Earlier
    // clients appended "matte" after requesting satin PLA, and the later word
    // caused the model to smooth away the print texture.
    const pz = personalization as Record<string, unknown>;
    const hasLettering = [pz.heading, pz.footnote, pz.petName, pz.date]
      .some((v) => typeof v === "string" && v.trim().length > 0);
    const exactLines = [pz.heading, pz.footnote]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim().toUpperCase());
    const exactText = exactLines.length
      ? ` The plinth lettering reads exactly ${exactLines.map((v) => `"${v}"`).join(" over ")} — letter for letter, nothing added, removed or respelled, whatever any other instruction says.`
      : "";
    const letteringRule = hasLettering
      ? exactText + " HARD CONSTRAINT — lettering: only the exact name/line the customer requested appears on the plinth, as RAISED lettering that physically protrudes outward from the flat front face, in bold sans-serif capitals, like a cast nameplate. The letters cast a tiny shadow because they stand proud of the face. Never engraved, carved, etched, debossed or recessed — sunken letters are a failed render. Never add any other word, name or date."
      : " HARD CONSTRAINT — NO LETTERING: the customer requested no text. The plinth front face must be completely blank, smooth and unmarked — no name, no letters, no numbers, no date, no monogram, no nameplate, no plaque, no symbols anywhere on the piece. Never invent a name. Any text at all is a failed render.";
    const productionAppearance =
      " Mandatory physical appearance: show exactly one sculpture from one three-quarter camera angle, centered in one clean product photograph. Never create a triptych, contact sheet, turnaround, comparison, collage, multiple angles, repeated sculptures, or multiple products." + letteringRule + " Show this as a photographed FDM 3D print in satin PLA, not as carved stone, ceramic, resin, wax, marble, or a smooth CG sculpture. Fine, regular horizontal layer lines must be visibly readable across the pet and plinth, catching a subtle PLA sheen under broad studio light. Preserve the reference animal's coat character as sculpted printable form: for curly, shaggy, woolly, or long-haired pets, model the visible curls, locks, tufts, and furry volume clearly while avoiding loose individual hairs or fragile strands. " + PLINTH_SHAPE + " The pet never sits behind the base. People never become part of the sculpture: sculpt the animal only — no human head, face, hands or body anywhere in the piece.";
    const printability =
      " Printability rule: no thin or fragile parts. Ears, wings, tails, paws, crests and beaks are thick, rounded and fused into the body or plinth — never sticking out freely or spread open. Wings fold tight against the body, tails wrap against the body or plinth, ears are chunky with no see-through gaps. Long or floppy ears (retrievers, spaniels, hounds, bassets, lop rabbits) are sculpted as one thick mass that hangs against the cheek and neck and blends broadly into the head and shoulder — never a thin free-hanging flap with air behind its full length. Fur is rendered as thick sculpted masses, never as fine separate tufts or wispy edges. Every feature must be at least as thick as a pencil at scale.";
    const revision = tweak
      ? ` Final customer revision: apply only this change while preserving the same animal, likeness, single sculpture, single camera angle, plinth, lettering, colour, material, and composition: ${tweak}`
      : "";
    const photoIsolation = " Reference isolation: the upload may be a phone screenshot or search-results page. Use ONLY the main real pet photo as a likeness reference. Ignore and completely remove phone status bars, browser/search controls, buttons, icons, watermarks, captions, frames, thumbnails and all existing text. Do not edit the screenshot in place: create an entirely new clean studio product photo containing only one pet sculpture and its plinth. " + (hasLettering ? "The only text allowed is the customer's requested plinth lettering." : "No text of any kind is allowed anywhere in the image.");
    // Server truth for expression: older browser prompts asked for an open-mouthed
    // smile, which made previews look unlike the shopper's photo.
    const expressionRule = sourceUrl
      ? " HARD CONSTRAINT — expression (overrides any earlier expression wording): copy the pet's real expression from the reference photo exactly. Look at the mouth in the photo first: if it is closed, the sculpture's mouth is fully closed, lips together, with no gap, teeth or tongue showing; only if the photo shows an open mouth or tongue may the sculpture show one, matching how open it is. Keep the same ear position, eyes and brow as the photo. Never add a smile, grin, panting mouth or tongue that isn't in the photo, and never make the face sad, droopy or solemn. A faithful likeness of the photo beats a cheerful idealised look — an invented smile is a failed render."
      : " Expression rule (overrides any earlier expression wording): a natural, relaxed, attentive face with a soft closed or gently open mouth — neither grinning nor sad.";
    // Server truth for colour: every piece is printed from ONE filament. The
    // model otherwise copies fur colours from the photo (grey muzzle, white
    // chest, dark eyes) — a two-tone render we physically cannot make.
    const COLOUR_WORDS: Record<string, string> = {
      "Bone White": "warm bone white", "Charcoal": "deep matte charcoal black",
      "Marble": "pale speckled marble grey", "Slate Grey": "cool slate grey",
      "Sand": "soft sand tan", "Blush": "muted blush pink",
    };
    const colourWord = COLOUR_WORDS[String(pz.colorLabel ?? "")] ?? "one single";
    const singleColourRule = ` HARD CONSTRAINT — ONE COLOUR (overrides everything above, including the photo): the whole piece is printed from a single ${colourWord} PLA filament. Sculpture, face, eyes, nose, muzzle, fur markings, plinth and lettering are all exactly the same ${colourWord} colour. Do NOT copy any colours or markings from the photo — no grey or white muzzle, no darker eyes or nose, no patches, no two-tone, no gradient, no paint, no contrasting base. Markings and eyes may appear only as sculpted shape and shadow, never as a different colour. Any second colour is a failed render.`;
    const compositionRule = " HARD CONSTRAINT — composition: a single square (1:1) product photo of ONE sculpture only, never two or more side by side, never a before/after or multiple views. The bust's chest is centred left-to-right on the base and faces the same direction as the base's front face; the base's front face and the pet's chest point toward the camera together, seen at the same slight three-quarter angle, so the bust and base read as one aligned object.";
    const effectivePrompt = `${prompt}${productionAppearance}${expressionRule}${printability}${revision}${photoIsolation}${singleColourRule}${compositionRule}`;
    const content: unknown[] = [{ type: "text", text: effectivePrompt }];
    if (sourceUrl) content.unshift({ type: "image_url", image_url: { url: sourceUrl } });

    let previewDataUrl: string | undefined;
    const MODELS = ["google/gemini-3-pro-image", "google/gemini-3-pro-image", "google/gemini-2.5-flash-image"];
    for (let attempt = 0; attempt < MODELS.length && !previewDataUrl; attempt++) {
      const model = MODELS[attempt];
      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content }],
          modalities: ["image", "text"],
        }),
      });
      if (res.status === 429) return json({ error: "We're at capacity for a moment — try again shortly." }, 429);
      if (res.status === 402) return json({ error: "AI capacity unavailable. Please try again later." }, 402);
      if (res.status === 403) {
        // Any workspace-level block (credit cap, policy, disabled AI) is on us,
        // never the buyer's photo — and it's terminal, so don't burn another
        // model attempt on it.
        const detail = (await res.text()).slice(0, 400);
        console.error("gateway 403", model, detail);
        return json({
          error: "Our studio is briefly out of capacity. Nothing's wrong with your photo — please try again shortly.",
          code: "AI_CAPACITY",
        }, 503);
      }
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 400);
        console.error("gateway error", model, res.status, detail);
        continue;
      }
      const data = await res.json();
      previewDataUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      if (!previewDataUrl) { console.error("no image returned", model, JSON.stringify(data).slice(0, 400)); continue; }
      // Trust gate: never show two busts side by side or a bust sliding off its base.
      const bytes = decodeDataUrl(previewDataUrl)?.bytes;
      let qc = bytes && looksLikeMultiPanel(imageSize(bytes)) ? { ok: false, reason: "multi-panel" } : { ok: true, reason: "" };
      if (qc.ok) qc = await reviewPreview(previewDataUrl, LOVABLE_API_KEY);
      if (!qc.ok) {
        console.warn("preview rejected by QC", model, qc.reason);
        previewDataUrl = undefined;
      }
    }

    if (!previewDataUrl) return json({ error: "We couldn't render that one. Try a clearer, well-lit photo." }, 502);

    const decodedPreview = decodeDataUrl(previewDataUrl);
    let previewUrl = previewDataUrl;
    if (decodedPreview) {
      const path = `originals/preview/${crypto.randomUUID()}.png`;
      const { error: pErr } = await admin.storage.from("product-images").upload(path, decodedPreview.bytes, {
        contentType: decodedPreview.mime,
        upsert: false,
      });
      if (!pErr) previewUrl = admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    }

    const { data: row } = await admin
      .from("originals_previews")
      .insert({
        user_id: userId,
        ip_hash: ipHash,
        sku_slug: skuSlug,
        personalization,
        source_image_url: sourceStoragePath,
        preview_image_url: previewUrl,
        photo_screen: photoScreen,
      })
      .select("id")
      .single();

    // Manufacturability runs silently in the background — the buyer never waits on it.
    if (row?.id && previewUrl.startsWith("http")) {
      (async () => {
        try {
          const eng = await fetch(`${SUPABASE_URL}/functions/v1/engineering-check`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${SERVICE_KEY}` },
            body: JSON.stringify({
              imageUrl: previewUrl,
              prompt: effectivePrompt,
              category: "Objects",
              manufacturingMethod: "fdm_us",
            }),
          });
          if (eng.ok) {
            await admin.from("originals_previews").update({ engineering: await eng.json() }).eq("id", row.id);
          }
        } catch (e) {
          console.error("engineering-check failed", e);
        }
      })();

      // The real 3D mesh + partner slice only runs once the buyer picks a size,
      // so we never spend a generation on a piece nobody is sizing up.

    }


    return json({
      previewId: row?.id ?? null,
      previewUrl,
      sourceUrl,
      remaining: unlimited
        ? null
        : auChannel || userId
          ? Math.max(0, FREE_PREVIEWS_PER_DAY - used - 1)
          : guestPreviewsRemaining(used, guestRevision),
      // Lets the page show the name the render (and the lettering) now uses.
      heading: typeof personalization.heading === "string" ? personalization.heading : null,
    });
  } catch (e) {
    console.error("originals-preview error", e);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});

async function reviewPreview(dataUrl: string, key: string): Promise<{ ok: boolean; reason: string }> {
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3.1-flash-lite",
        messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: dataUrl } }, { type: "text", text: QC_PROMPT }] }],
      }),
    });
    if (!res.ok) return { ok: true, reason: `qc-unavailable-${res.status}` };
    const data = await res.json();
    return parseQcVerdict(String(data.choices?.[0]?.message?.content ?? ""));
  } catch {
    return { ok: true, reason: "qc-error" };
  }
}
