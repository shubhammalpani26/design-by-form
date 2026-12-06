import { createClient } from "npm:@supabase/supabase-js@2";
import { sendAppEmail } from "./appEmail.ts";
import { sendMetaEvent } from "./metaCapi.ts";

const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

interface AuOrderRow {
  id: string;
  status: string;
  customer_email: string;
  items: Array<{ name: string; detail?: string; quantity: number; amountAud: number }>;
  total_aud: number;
  currency: string;
  preview_image_url: string;
  dispatch_estimate: string;
  sculpture_preview_id: string | null;
  meta_tracking: Record<string, unknown> | null;
  meta_capi_sent_at: string | null;
  confirmation_email_sent_at: string | null;
}

async function sendReceipt(order: AuOrderRow) {
  const templateData = {
    orderId: order.id,
    previewImageUrl: order.preview_image_url,
    items: order.items,
    totalAud: Number(order.total_aud),
    dispatchEstimate: order.dispatch_estimate,
    sculptureAdded: Boolean(order.sculpture_preview_id),
  };
  const customer = await sendAppEmail("au-keepsake-order-confirmation", order.customer_email, {
    templateData,
    idempotencyKey: `au-order-confirmation-${order.id}`,
    replyTo: "contact@nyzora.ai",
  });
  if (customer.sent) {
    await db().from("au_keepsake_orders").update({ confirmation_email_sent_at: new Date().toISOString() }).eq("id", order.id).is("confirmation_email_sent_at", null);
  }
  await sendAppEmail("au-keepsake-order-confirmation", "contact@nyzora.ai", {
    templateData,
    idempotencyKey: `au-order-internal-${order.id}`,
    replyTo: "contact@nyzora.ai",
  });
}

async function reportPurchase(order: AuOrderRow) {
  if (order.meta_capi_sent_at || !order.meta_tracking) return;
  const tracking = order.meta_tracking as never;
  const ok = await sendMetaEvent({
    eventName: "Purchase",
    eventId: order.id,
    tracking,
    valueAud: Number(order.total_aud),
    contentIds: ["au-keepsake"],
    numItems: order.items.reduce((sum, item) => sum + item.quantity, 0),
  });
  if (ok) await db().from("au_keepsake_orders").update({ meta_capi_sent_at: new Date().toISOString() }).eq("id", order.id).is("meta_capi_sent_at", null);
}

/** Idempotent paid transition + notifications only. AU manufacturing is always manual. */
export async function markAuKeepsakePaid(providerOrderId: string, paymentId: string | null, email: string | null, amountPaid?: number, currency?: string) {
  const admin = db();
  const { data: order } = await admin.from("au_keepsake_orders").select("*").eq("provider_order_id", providerOrderId).maybeSingle();
  if (!order) return { found: false, paid: false };
  if (currency && currency !== "AUD") throw new Error("Unexpected payment currency.");
  if (amountPaid !== undefined && amountPaid !== Math.round(Number(order.total_aud) * 100)) throw new Error("Paid amount does not match the order.");
  const { data: claimed } = await admin.from("au_keepsake_orders").update({
    status: "paid",
    paid_at: new Date().toISOString(),
    provider_payment_id: paymentId ?? order.provider_payment_id,
    customer_email: email ?? order.customer_email,
    keepsake_fulfillment_status: "ready",
    sculpture_fulfillment_status: order.sculpture_preview_id ? "awaiting_admin_approval" : "not_added",
    updated_at: new Date().toISOString(),
  }).eq("id", order.id).in("status", ["pending", "failed"]).select("*").single();
  const current = (claimed ?? order) as AuOrderRow;
  if (current.status !== "paid") return { found: true, paid: false };
  if (!current.confirmation_email_sent_at) await sendReceipt(current);
  await reportPurchase(current);
  return { found: true, paid: true, orderId: current.id };
}

export async function markAuKeepsakeFailed(providerOrderId: string) {
  const { data } = await db().from("au_keepsake_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("provider_order_id", providerOrderId).eq("status", "pending").select("id");
  return { found: Boolean(data?.length) };
}
