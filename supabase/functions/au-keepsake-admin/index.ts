import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@4";
import { requireCaller, unauthorized } from "../_shared/requireCaller.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const RequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }),
  z.object({ action: z.literal("download"), orderId: z.string().uuid() }),
  z.object({ action: z.literal("mark_sent"), orderId: z.string().uuid(), target: z.enum(["keepsake", "sculpture"]), trackingNumber: z.string().trim().max(100).optional() }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const caller = await requireCaller(req);
  if (!caller || caller.kind !== "user" || !caller.userId) return unauthorized(corsHeaders);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: isAdmin } = await admin.rpc("has_role", { _user_id: caller.userId, _role: "admin" });
  if (isAdmin !== true) return json({ error: "Admin access required." }, 403);
  const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid request." }, 400);
  const body = parsed.data;

  try {
    if (body.action === "list") {
      const { data: orders, error } = await admin.from("au_keepsake_orders").select("id, customer_name, customer_email, customer_phone, shipping_address, items, frame_color, design_path, preview_image_url, sculpture_preview_url, total_aud, status, dispatch_estimate, created_at, paid_at, keepsake_fulfillment_status, keepsake_sent_at, sculpture_fulfillment_status, sculpture_sent_at, tracking_number, sculpture_tracking_number").order("created_at", { ascending: false }).limit(100);
      if (error) return json({ error: error.message }, 500);
      return json({ orders: orders ?? [] });
    }
    const { data: order } = await admin.from("au_keepsake_orders").select("id, status, design_file_path, sculpture_preview_id, keepsake_fulfillment_status, sculpture_fulfillment_status").eq("id", body.orderId).maybeSingle();
    if (!order) return json({ error: "Order not found." }, 404);
    if (body.action === "download") {
      const { data, error } = await admin.storage.from("au-keepsake-uploads").createSignedUrl(order.design_file_path, 3600);
      if (error || !data?.signedUrl) return json({ error: "The design file could not be prepared." }, 500);
      return json({ downloadUrl: data.signedUrl, fileName: `nyzora-au-${order.id.slice(0, 8)}-highest-resolution` });
    }
    if (order.status !== "paid") return json({ error: "Only paid orders can be marked as sent." }, 400);
    if (body.target === "sculpture" && !order.sculpture_preview_id) return json({ error: "This order has no sculpture add-on." }, 400);
    const now = new Date().toISOString();
    const update = body.target === "keepsake"
      ? { keepsake_fulfillment_status: "sent", keepsake_sent_at: now, tracking_number: body.trackingNumber || null, updated_at: now }
      : { sculpture_fulfillment_status: "sent", sculpture_sent_at: now, sculpture_tracking_number: body.trackingNumber || null, updated_at: now };
    const { error } = await admin.from("au_keepsake_orders").update(update).eq("id", order.id).eq(body.target === "keepsake" ? "keepsake_fulfillment_status" : "sculpture_fulfillment_status", body.target === "keepsake" ? "ready" : "awaiting_admin_approval");
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  } catch (error) {
    console.error("au-keepsake-admin error", error);
    return json({ error: "The admin action failed. Please try again." }, 500);
  }
});
