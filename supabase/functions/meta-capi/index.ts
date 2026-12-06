import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { sendMetaEvent, trackingFromRequest } from "../_shared/metaCapi.ts";

/** Browser → consent-gated server relay. Purchase is sent only by payment confirmation. */
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const ALLOWED = new Set(["InitiateCheckout", "PageView", "AuKeepsakePreviewGenerated", "AuKeepsakeSculptureShow", "AuKeepsakeSculptureAdded"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => null);
    const eventId = typeof body?.eventId === "string" ? body.eventId : "";
    const eventName = String(body?.eventName ?? "");
    if (!ALLOWED.has(eventName) || !/^[\w-]{8,80}$/.test(eventId)) {
      return json({ error: "Invalid event." }, 400);
    }
    const auEvent = eventName !== "InitiateCheckout" || Array.isArray(body?.contentIds) && body.contentIds.includes("au-keepsake");
    if (eventName === "PageView" && (!Array.isArray(body?.contentIds) || !body.contentIds.includes("au-keepsake"))) {
      return json({ error: "Invalid page view." }, 400);
    }
    const valueUsd = auEvent ? Number.NaN : Number(body.valueUsd);
    const valueAud = auEvent ? Number(body.valueAud) : Number.NaN;
    const pieces = Number(body.numItems);
    const sku = typeof body.skuSlug === "string" ? body.skuSlug.slice(0, 80) : "originals";
    const contentIds = auEvent ? ["au-keepsake"] : [sku];
    const tracking = trackingFromRequest(req, body.tracking);
    if (!tracking) return json({ error: "Missing tracking." }, 400);
    const ok = await sendMetaEvent({
      eventName: eventName as never,
      eventId,
      tracking,
      valueUsd: Number.isFinite(valueUsd) && valueUsd > 0 && valueUsd < 10000 ? valueUsd : undefined,
      valueAud: Number.isFinite(valueAud) && valueAud > 0 && valueAud < 10000 ? valueAud : undefined,
      numItems: Number.isFinite(pieces) && pieces > 0 && pieces < 50 ? pieces : undefined,
      contentIds,
      designPath: body.designPath === "upload" || body.designPath === "ai" ? body.designPath : undefined,
    });
    return json({ ok });
  } catch (e) {
    console.error(e);
    return json({ ok: false }, 200);
  }
});
