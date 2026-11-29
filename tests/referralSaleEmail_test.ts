import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { referralEmailReport, type ReferralEmailCommission } from "../supabase/functions/_shared/referralEmailReport.ts";
import { notifyReferralSale } from "../supabase/functions/_shared/referralSaleEmail.ts";

const now = new Date("2026-11-29T12:00:00Z");
const row = (patch: Partial<ReferralEmailCommission> = {}): ReferralEmailCommission => ({
  order_id: "o1", code: "PAWS5", rate: .2, basis_usd: 56.05, earned_usd: 11.21,
  state: "pending_delivery", eligible_at: null, created_at: "2026-11-29T08:00:00Z",
  originals_orders: { group_id: "basket1" }, ...patch,
});
Deno.test("sale email shows commission and this month's cumulative earnings", () => {
  const report = referralEmailReport([row(), row({ order_id: "o2", earned_usd: 16.91, originals_orders: { group_id: "basket2" } })], ["o1"], [], now);
  assertEquals(report.orderPaidUsd, 56.05);
  assertEquals(report.orderEarnedUsd, 11.21);
  assertEquals(report.monthEarnedUsd, 28.12);
  assertEquals(report.monthOrders, 2);
});
Deno.test("Statement retains 30% commission from the stored ledger", () => {
  assertEquals(referralEmailReport([row({ rate: .3, basis_usd: 125.1, earned_usd: 37.53 })], ["o1"], [], now).orderEarnedUsd, 37.53);
});
Deno.test("second copy uses full $98 paid basis and $19.60 commission", () => {
  const report = referralEmailReport([row({ basis_usd: 98, earned_usd: 19.6 })], ["o1"], [], now);
  assertEquals(report.orderPaidUsd, 98);
  assertEquals(report.orderEarnedUsd, 19.6);
  assertEquals(report.monthOrders, 1);
});
Deno.test("month starts at UTC boundary and excludes old and future sales", () => {
  const report = referralEmailReport([row(), row({ order_id: "old", created_at: "2026-10-31T23:59:59Z" }), row({ order_id: "future", created_at: "2026-12-01T00:00:00Z" })], ["o1"], [], now);
  assertEquals(report.monthEarnedUsd, 11.21);
  assertEquals(referralEmailReport([row()], [], [], new Date("2026-12-01T00:00:00Z")).monthEarnedUsd, 0);
});
Deno.test("void and free orders cannot inflate monthly earnings", () => {
  const report = referralEmailReport([row(), row({ state: "void" }), row({ basis_usd: 0, earned_usd: 0 })], ["o1"], [], now);
  assertEquals(report.monthEarnedUsd, 11.21);
});
Deno.test("email separates delivery-pending and delivered earnings, neither payable this month", () => {
  const report = referralEmailReport([row(), row({ order_id: "o2", state: "delivered", eligible_at: "2026-11-28T00:00:00Z", earned_usd: 16.91 })], ["o1"], [], now);
  assertEquals(report.monthPendingUsd, 11.21);
  assertEquals(report.monthDeliveredUsd, 16.91);
  assertEquals(report.netPayableUsd, 0);
});
Deno.test("completed-month net payable subtracts recorded payments", () => {
  const report = referralEmailReport([row({ state: "delivered", eligible_at: "2026-10-31T23:59:59Z", created_at: "2026-10-20T00:00:00Z" })], [], [{ amount_usd: 5 }], now);
  assertEquals(report.netPayableUsd, 6.21);
});
Deno.test("prior order delivered exactly this month is not payable until next month", () => {
  const report = referralEmailReport([row({ state: "delivered", eligible_at: "2026-11-01T00:00:00+00:00", created_at: "2026-10-20T00:00:00Z" })], [], [], now);
  assertEquals(report.netPayableUsd, 0);
});
Deno.test("refunded commission after payout stays a negative adjustment, never negative payable", () => {
  const report = referralEmailReport([row({ state: "void" })], [], [{ amount_usd: 5 }], now);
  assertEquals(report.netPayableUsd, 0);
  assertEquals(report.adjustmentUsd, -5);
});

// In-memory query adapter exercises the actual server notification flow without
// sending email, modifying real orders or contacting payment/manufacturing APIs.
type RecordRow = Record<string, any>;
class Query {
  rows: RecordRow[];
  singleRow = false;
  constructor(rows: RecordRow[]) { this.rows = [...rows]; }
  select(_columns: string) { return this; }
  eq(key: string, value: unknown) { this.rows = this.rows.filter(r => r[key] === value); return this; }
  neq(key: string, value: unknown) { this.rows = this.rows.filter(r => r[key] !== value); return this; }
  in(key: string, values: unknown[]) { this.rows = this.rows.filter(r => values.includes(r[key])); return this; }
  gte(key: string, value: string) { this.rows = this.rows.filter(r => Date.parse(r[key]) >= Date.parse(value)); return this; }
  order(_key: string) { return this; }
  range(from: number, to: number) { this.rows = this.rows.slice(from, to + 1); return this; }
  single() { this.singleRow = true; return this; }
  then(resolve: (v: unknown) => unknown) { return Promise.resolve(resolve({ data: this.singleRow ? this.rows[0] : this.rows, error: null })); }
}
function fixture(patch: RecordRow = {}) {
  const tables: Record<string, RecordRow[]> = {
    originals_orders: [{ id: "o1", provider_order_id: "rp1", status: "paid", amount_usd: 98, payment_provider: "razorpay", production_status: "queued", ...patch }],
    referral_commissions: [{ id: "c1", partner_id: "p1", ...row({ basis_usd: 98, earned_usd: 19.6 }) }],
    referral_partners: [{ id: "p1", name: "Alex", email: "alex@example.com" }],
    referral_partner_payments: [],
  };
  return { tables, db: { from: (name: string) => new Query(tables[name] ?? []) } as unknown as SupabaseClient };
}
Deno.test("paid referral sends one partner email per basket, deduped across retries", async () => {
  const { db, tables } = fixture();
  tables.originals_orders.push({ ...tables.originals_orders[0], id: "o2", amount_usd: 89 });
  tables.referral_commissions.push({ ...tables.referral_commissions[0], id: "c2", order_id: "o2", basis_usd: 89, earned_usd: 17.8 });
  const delivered = new Map<string, RecordRow>();
  let calls = 0;
  const send = async (email: string, data: RecordRow, key: string) => { calls++; assertEquals(email, "alex@example.com"); delivered.set(key, data); };
  await notifyReferralSale(db, "rp1", send, now);
  assertEquals(calls, 1);
  assertEquals([...delivered.values()][0].orderEarnedUsd, 37.4);
  assertEquals([...delivered.values()][0].monthOrders, 1);
  await notifyReferralSale(db, "rp1", send, now);
  assertEquals(delivered.size, 1);
  assertEquals([...delivered.keys()][0], "referral-sale-rp1-p1");
});
for (const [label, patch] of Object.entries({ free: { amount_usd: 0 }, unpaid: { status: "pending" }, test: { payment_provider: "test" }, internal: { payment_provider: "internal_test" }, cancelled: { production_status: "cancelled" } })) {
  Deno.test(`${label} order never sends partner earnings email`, async () => {
    const { db } = fixture(patch); let sent = 0;
    await notifyReferralSale(db, "rp1", async () => { sent++; });
    assertEquals(sent, 0);
  });
}
Deno.test("no retroactive email blast for sales before feature activation", async () => {
  const { db, tables } = fixture(); tables.referral_commissions[0].created_at = "2026-11-28T08:00:00Z";
  let sent = 0; await notifyReferralSale(db, "rp1", async () => { sent++; }); assertEquals(sent, 0);
});
Deno.test("suppression is normal and is not bypassed", async () => {
  const { db } = fixture(); let attempts = 0;
  await notifyReferralSale(db, "rp1", async () => { attempts++; return { sent: false, reason: "recipient_suppressed" }; });
  assertEquals(attempts, 1);
});
Deno.test("send errors propagate for signed webhook retry with the same key", async () => {
  const { db } = fixture(); const keys: string[] = [];
  await assertRejects(() => notifyReferralSale(db, "rp1", async (_email, _data, key) => { keys.push(key); throw new Error("temporary send error"); }));
  await notifyReferralSale(db, "rp1", async (_email, _data, key) => { keys.push(key); });
  assertEquals(keys, ["referral-sale-rp1-p1", "referral-sale-rp1-p1"]);
});
Deno.test("each partner receives only their own sale and monthly figures", async () => {
  const { db, tables } = fixture();
  tables.originals_orders.push({ ...tables.originals_orders[0], id: "o2" });
  tables.referral_commissions.push({ ...tables.referral_commissions[0], order_id: "o2", partner_id: "p2", earned_usd: 9.8 });
  tables.referral_partners.push({ id: "p2", name: "Sam", email: "sam@example.com" });
  const sent: RecordRow[] = [];
  await notifyReferralSale(db, "rp1", async (email, data) => { sent.push({ email, earned: data.orderEarnedUsd }); });
  assertEquals(sent, [{ email: "alex@example.com", earned: 19.6 }, { email: "sam@example.com", earned: 9.8 }]);
});