import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { referralEmailReport, type ReferralEmailCommission } from "./referralEmailReport.ts";

// No historical mail blast: only sales recorded after this feature went live.
export const REFERRAL_EMAIL_START = "2026-11-29T07:02:19Z";
type SendSale = (recipient: string, data: Record<string, unknown>, key: string) => Promise<unknown>;

/** Called only after verified payment; recipients and amounts come from the ledger. */
export async function notifyReferralSale(admin: SupabaseClient, providerOrderId: string, send: SendSale, now = new Date()) {
  const { data: orders, error: orderError } = await admin.from("originals_orders")
    .select("id,status,amount_usd,payment_provider,production_status")
    .eq("provider_order_id", providerOrderId);
  if (orderError) throw orderError;
  const ids = (orders ?? []).filter(o => ["paid", "fulfilled"].includes(o.status)
    && Number(o.amount_usd) > 0 && !["test", "internal_test"].includes(o.payment_provider)
    && o.production_status !== "cancelled").map(o => o.id);
  if (!ids.length) return;

  const { data: sales, error: saleError } = await admin.from("referral_commissions")
    .select("partner_id,order_id,state,created_at").in("order_id", ids)
    .gte("created_at", REFERRAL_EMAIL_START).neq("state", "void");
  if (saleError) throw saleError;
  for (const partnerId of new Set((sales ?? []).map(c => c.partner_id))) {
    const { data: partner, error: partnerError } = await admin.from("referral_partners")
      .select("name,email").eq("id", partnerId).single();
    if (partnerError) throw partnerError;
    if (!partner?.email) continue;
    const ledger: ReferralEmailCommission[] = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await admin.from("referral_commissions")
        .select("order_id,code,rate,basis_usd,earned_usd,state,eligible_at,created_at,originals_orders(group_id)")
        .eq("partner_id", partnerId).order("id").range(from, from + 499);
      if (error) throw error;
      ledger.push(...(data ?? []) as unknown as ReferralEmailCommission[]);
      if (!data || data.length < 500) break;
    }
    const payments: { amount_usd: number }[] = [];
    for (let from = 0; ; from += 500) {
      const { data, error } = await admin.from("referral_partner_payments")
        .select("amount_usd").eq("partner_id", partnerId).order("id").range(from, from + 499);
      if (error) throw error;
      payments.push(...(data ?? []));
      if (!data || data.length < 500) break;
    }
    const report = referralEmailReport(ledger, ids, payments, now);
    if (report.orderEarnedUsd <= 0) continue;
    // Exactly one email per partner per paid basket, including second copies.
    await send(partner.email, { partnerName: partner.name, ...report },
      `referral-sale-${providerOrderId}-${partnerId}`);
  }
}