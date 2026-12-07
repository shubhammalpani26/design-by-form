import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@4";
import { AU_STATE_CODES, auDispatchEstimate, auPhoneInternational, priceAuOrder, validAuPhoneWhenProvided, validAuPostcode } from "../_shared/auKeepsake.ts";
import { hashAuIp, requestIp } from "../_shared/auPreviewUsage.ts";
import { createRazorpayOrder, fetchRazorpayOrder, fetchRazorpayPayment, razorpayConfigured, razorpayKeyId, verifyPaymentSignature } from "../_shared/razorpay.ts";
import { trackingFromRequest } from "../_shared/metaCapi.ts";
import { markAuKeepsakePaid } from "../_shared/auKeepsakePaid.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const CustomerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(24).default(""),
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120).default(""),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().toUpperCase().min(2).max(3),
  postcode: z.string().trim().regex(/^\d{4}$/),
});
const CreateSchema = z.object({
  action: z.literal("create"),
  previewId: z.string().uuid(),
  returnUrl: z.string().url().max(500),
  printQuantity: z.number().int().min(0).max(10),
  mugQuantity: z.number().int().min(0).max(10),
  sculptureAdded: z.boolean(),
  frameColor: z.enum(["black", "white", "oak"]).nullable().optional(),
  customer: CustomerSchema,
  tracking: z.unknown().optional(),
});
const ConfirmSchema = z.object({ action: z.literal("confirm"), orderId: z.string().uuid(), paymentId: z.string().max(100).optional(), signature: z.string().max(256).optional() });
const StatusSchema = z.object({ action: z.literal("status"), orderId: z.string().uuid() });
const RequestSchema = z.discriminatedUnion("action", [CreateSchema, ConfirmSchema, StatusSchema]);

function publicOrder(order: any) {
  const email = String(order.customer_email ?? "");
  return {
    id: order.id,
    status: order.status,
    items: order.items,
    totalAud: Number(order.total_aud),
    currency: "AUD",
    previewImageUrl: order.preview_image_url,
    sculpturePreviewUrl: order.sculpture_preview_url,
    dispatchEstimate: order.dispatch_estimate,
    sculptureAdded: Boolean(order.sculpture_preview_id),
    emailMasked: email ? email.replace(/^(.).*(@.*)$/, "$1•••$2") : null,
    paidAt: order.paid_at,
    keepsakeSentAt: order.keepsake_sent_at,
    sculptureSentAt: order.sculpture_sent_at,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Please complete all required delivery details in the Australian format." }, 400);
  const body = parsed.data;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
    if (body.action === "status") {
      const { data: order } = await admin.from("au_keepsake_orders").select("*").eq("id", body.orderId).maybeSingle();
      return order ? json({ order: publicOrder(order) }) : json({ error: "Order not found." }, 404);
    }

    if (body.action === "confirm") {
      const { data: order } = await admin.from("au_keepsake_orders").select("*").eq("id", body.orderId).maybeSingle();
      if (!order?.provider_order_id) return json({ error: "Order not found." }, 404);
      if (order.status !== "paid") {
        if (body.paymentId && body.signature) {
          const valid = await verifyPaymentSignature(order.provider_order_id, body.paymentId, body.signature);
          if (!valid) return json({ error: "Payment verification failed." }, 400);
        }
        const providerOrder = await fetchRazorpayOrder(order.provider_order_id);
        if (providerOrder.status === "paid") {
          let email = order.customer_email;
          let paymentId = body.paymentId ?? null;
          if (paymentId) {
            const payment = await fetchRazorpayPayment(paymentId).catch(() => null);
            if (payment?.order_id === order.provider_order_id) email = payment.email || email;
          }
          await markAuKeepsakePaid(order.provider_order_id, paymentId, email, providerOrder.amount_paid, providerOrder.currency);
        }
      }
      const { data: refreshed } = await admin.from("au_keepsake_orders").select("*").eq("id", order.id).maybeSingle();
      return json({ order: publicOrder(refreshed ?? order) });
    }

    const customer = body.customer;
    if (!AU_STATE_CODES.has(customer.state)) return json({ error: "Choose an Australian state or territory." }, 400);
    if (!validAuPostcode(customer.postcode)) return json({ error: "Enter a four-digit Australian postcode." }, 400);
    if (!validAuPhoneWhenProvided(customer.phone)) return json({ error: "Enter an Australian phone number, such as 0412 345 678, or leave it blank." }, 400);
    if (!/^https?:\/\//.test(body.returnUrl)) return json({ error: "Invalid return URL." }, 400);
    const priced = priceAuOrder(body);
    if (priced.printQuantity > 0 && !body.frameColor) return json({ error: "Choose a frame colour." }, 400);
    if (priced.printQuantity === 0 && body.frameColor) return json({ error: "A frame colour only applies to a framed print." }, 400);

    let userId: string | null = null;
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    if (token) {
      const { data } = await admin.auth.getUser(token);
      userId = data?.user?.id ?? null;
    }
    const ipHash = await hashAuIp(requestIp(req));
    const { data: preview } = await admin.from("au_keepsake_previews").select("*").eq("id", body.previewId).maybeSingle();
    const owns = preview && ((userId && preview.user_id === userId) || preview.ip_hash === ipHash);
    if (!preview || !owns) return json({ error: "We couldn't find that design on this device. Please create it again." }, 404);
    if (!preview.approved_at) return json({ error: "Approve your design before checkout." }, 400);
    if (typeof preview.photo_screen === "string" && preview.photo_screen.startsWith("rejected")) return json({ error: "This design didn't pass the photo check. Please create another." }, 400);
    if (body.sculptureAdded && (!preview.sculpture_preview_id || !preview.sculpture_preview_url)) return json({ error: "Create your sculpture preview with “Show me” before adding it." }, 400);

    const items = [
      ...(priced.printQuantity ? [{ key: "framed_print", name: "Framed print", detail: `30×40 cm · ${body.frameColor} frame`, quantity: priced.printQuantity, unitAud: 89, amountAud: priced.printCents / 100 }] : []),
      ...(priced.mugQuantity ? [{ key: "mug", name: "Photo mug", detail: "Your approved design", quantity: priced.mugQuantity, unitAud: 34.95, amountAud: priced.mugCents / 100 }] : []),
      ...(priced.sculptureAdded ? [{ key: "sculpture", name: "Hand-finished pet sculpture", detail: "Made in the USA · ships separately", quantity: 1, unitAud: 139, amountAud: 139 }] : []),
    ];
    const dispatchEstimate = auDispatchEstimate(new Date(preview.approved_at));
    const shippingAddress = {
      name: customer.name,
      phone: customer.phone,
      address: {
        line1: customer.line1,
        line2: customer.line2 || null,
        city: customer.city,
        state: customer.state,
        postal_code: customer.postcode,
        country: "AU",
      },
    };
    const { data: order, error } = await admin.from("au_keepsake_orders").insert({
      preview_id: preview.id,
      user_id: userId,
      customer_name: customer.name,
      customer_email: customer.email.toLowerCase(),
      customer_phone: customer.phone,
      shipping_address: shippingAddress,
      items,
      frame_color: priced.printQuantity ? body.frameColor : null,
      design_path: preview.design_path,
      design_file_path: preview.design_file_path,
      preview_image_url: preview.preview_image_url,
      sculpture_preview_id: body.sculptureAdded ? preview.sculpture_preview_id : null,
      sculpture_preview_url: body.sculptureAdded ? preview.sculpture_preview_url : null,
      sculpture_fulfillment_status: body.sculptureAdded ? "awaiting_admin_approval" : "not_added",
      total_aud: priced.totalAud,
      currency: "AUD",
      approved_at: preview.approved_at,
      dispatch_estimate: dispatchEstimate,
      meta_tracking: trackingFromRequest(req, body.tracking),
    }).select("id").single();
    if (error || !order) return json({ error: "We couldn't start your order. Please try again." }, 500);
    if (!razorpayConfigured()) return json({ error: "AUD card payments are not available yet. No charge has been made." }, 503);

    try {
      const providerOrder = await createRazorpayOrder({
        receipt: `au_${order.id.replace(/-/g, "").slice(0, 32)}`,
        amount: priced.totalAud,
        currency: "AUD",
        notes: { order_id: order.id, flow: "au_keepsake", amount_aud: priced.totalAud.toFixed(2) },
      });
      if (providerOrder.currency !== "AUD") {
        console.error("Razorpay returned a non-AUD order", providerOrder.id, providerOrder.currency);
        return json({ error: "We couldn't open an Australian-dollar payment. No other currency was used and no charge was made." }, 503);
      }
      await admin.from("au_keepsake_orders").update({ provider_order_id: providerOrder.id, updated_at: new Date().toISOString() }).eq("id", order.id);
      return json({
        orderId: order.id,
        providerOrderId: providerOrder.id,
        keyId: razorpayKeyId(),
        amount: providerOrder.amount,
        currency: providerOrder.currency,
        totalAud: priced.totalAud,
        dispatchEstimate,
        description: `Nyzora Australia keepsake pre-order — ${items.map((item) => `${item.name} ×${item.quantity}`).join(", ")}`,
        prefill: { name: customer.name, email: customer.email, contact: customer.phone ? auPhoneInternational(customer.phone) : undefined },
      });
    } catch (paymentError) {
      console.error("AU Razorpay order failed", paymentError);
      return json({ error: "We couldn't start an Australian-dollar card payment. No other currency was used and no charge was made. Please try again." }, 503);
    }
  } catch (error) {
    console.error("au-keepsake-checkout error", error);
    const message = error instanceof Error ? error.message : "Checkout is temporarily unavailable.";
    return json({ error: message.includes("Quantities") || message.includes("Choose a framed") ? message : "Checkout is temporarily unavailable. Please try again." }, 500);
  }
});
