import { onTrackingAllowed } from "@/lib/consent";
import { initMetaPixel, metaTrackingContext, trackMetaCustom, trackMetaStandard } from "@/lib/metaPixel";

let auPageViewFired = false;
export function trackAuPageView() {
  if (auPageViewFired) return;
  auPageViewFired = true;
  initMetaPixel();
  const eventId = `au-pv-${crypto.randomUUID()}`;
  trackMetaStandard("PageView", { content_category: "au_keepsake", content_ids: ["au-keepsake"] }, eventId);
  onTrackingAllowed(() => {
  const tracking = metaTrackingContext();
  if (tracking) void import("@/integrations/supabase/client").then(({ supabase }) => supabase.functions.invoke("meta-capi", { body: { eventName: "PageView", eventId, contentIds: ["au-keepsake"], tracking } })).catch(() => undefined);
  });
}

export type AuMetaEvent = "preview_generated" | "sculpture_show" | "sculpture_added";
const NAMES = {
  preview_generated: "AuKeepsakePreviewGenerated",
  sculpture_show: "AuKeepsakeSculptureShow",
  sculpture_added: "AuKeepsakeSculptureAdded",
} as const;

/** AU custom events share one browser/server id and stay behind ad consent. */
export function trackAuKeepsakeEvent(event: AuMetaEvent, designPath?: "upload" | "ai") {
  const eventName = NAMES[event];
  const eventId = `au-${event}-${crypto.randomUUID()}`;
  const params = { content_category: "au_keepsake", content_ids: ["au-keepsake"], ...(designPath ? { design_path: designPath } : {}) };
  trackMetaCustom(eventName, params, eventId);
  const tracking = metaTrackingContext();
  if (tracking) {
    void import("@/integrations/supabase/client").then(({ supabase }) => supabase.functions.invoke("meta-capi", {
      body: { eventName, eventId, contentIds: ["au-keepsake"], designPath, tracking },
    })).catch(() => undefined);
  }
}

export function trackAuCheckout(valueAud: number, items: number) {
  const eventId = `au-ic-${crypto.randomUUID()}`;
  const params = { content_ids: ["au-keepsake"], content_type: "product", content_category: "au_keepsake", num_items: items, value: valueAud, currency: "AUD" };
  trackMetaStandard("InitiateCheckout", params, eventId);
  const tracking = metaTrackingContext();
  if (tracking) {
    void import("@/integrations/supabase/client").then(({ supabase }) => supabase.functions.invoke("meta-capi", {
      body: { eventName: "InitiateCheckout", eventId, contentIds: ["au-keepsake"], valueAud, numItems: items, tracking },
    })).catch(() => undefined);
  }
}

export function trackAuPurchase(orderId: string, valueAud: number, items: number) {
  trackMetaStandard("Purchase", {
    content_ids: ["au-keepsake"], content_type: "product", content_category: "au_keepsake",
    num_items: items, value: valueAud, currency: "AUD",
  }, orderId);
}
