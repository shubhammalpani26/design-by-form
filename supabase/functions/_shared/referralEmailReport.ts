export interface ReferralEmailCommission {
  order_id: string;
  code: string;
  rate: number;
  basis_usd: number;
  earned_usd: number;
  state: string;
  eligible_at: string | null;
  created_at: string;
  originals_orders?: { group_id: string | null } | null;
}

const money = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Same UTC month boundaries and delivery-based payable rules as Partners. */
export function referralEmailReport(
  ledger: ReferralEmailCommission[],
  orderIds: string[],
  payments: { amount_usd: number }[],
  now = new Date(),
) {
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const active = ledger.filter(c => c.state !== "void" && Number(c.basis_usd) > 0);
  const month = active.filter(c => Date.parse(c.created_at) >= start && Date.parse(c.created_at) <= now.getTime());
  const sale = active.filter(c => orderIds.includes(c.order_id));
  const sum = (rows: ReferralEmailCommission[]) => money(rows.reduce((n, c) => n + Number(c.earned_usd), 0));
  const priorDelivered = active.filter(c => c.state === "delivered" && c.eligible_at && Date.parse(c.eligible_at) < start);
  const balance = money(sum(priorDelivered) - payments.reduce((n, p) => n + Number(p.amount_usd), 0));
  return {
    monthLabel: now.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
    orderEarnedUsd: sum(sale),
    orderPaidUsd: money(sale.reduce((n, c) => n + Number(c.basis_usd), 0)),
    codes: [...new Set(sale.map(c => c.code))].join(", "),
    rates: [...new Set(sale.map(c => `${Math.round(Number(c.rate) * 100)}%`))].join(" / "),
    monthEarnedUsd: sum(month),
    monthOrders: new Set(month.map(c => c.originals_orders?.group_id || c.order_id)).size,
    monthPendingUsd: sum(month.filter(c => c.state === "pending_delivery")),
    monthDeliveredUsd: sum(month.filter(c => c.state === "delivered")),
    netPayableUsd: Math.max(0, balance),
    adjustmentUsd: Math.min(0, balance),
  };
}