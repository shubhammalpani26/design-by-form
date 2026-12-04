/**
 * Display mirror of the server-side second-copy price in
 * supabase/functions/_shared/originalsPricing.ts — the server is the source
 * of truth and re-prices every order; this only renders the offer.
 * Owner decision 2026-11-22: 35% off → $39 Petite / $58 Standard / $90 Statement.
 */
export const SECOND_COPY_RATIO = 0.65;

export function secondCopyUsd(unitUsd: number): number {
  return Math.max(39, Math.round(unitUsd * SECOND_COPY_RATIO));
}

/**
 * Display mirror of HOLIDAY_OFFER in supabase/functions/_shared/originalsPricing.ts
 * (the server charges the real price). Owner decision 2026-12-04: $10 off
 * every pet piece until the end of Dec 14 US Pacific, then back to list.
 */
export const HOLIDAY_OFFER = {
  offUsd: 10,
  endsAtMs: Date.parse("2026-12-15T08:00:00Z"),
  label: "Christmas offer · $10 off until Dec 14",
};

const OFFER_SKUS = new Set(["pet-silhouette-keepsake", "pet-portrait-sculpture"]);

export const holidayOfferActive = (nowMs: number = Date.now()) => nowMs < HOLIDAY_OFFER.endsAtMs;

export function holidayOffUsd(skuSlug: string, nowMs: number = Date.now()): number {
  return OFFER_SKUS.has(skuSlug) && holidayOfferActive(nowMs) ? HOLIDAY_OFFER.offUsd : 0;
}

/** Price a shopper pays now for a size whose regular price is `listUsd`. */
export const salePrice = (skuSlug: string, listUsd: number, nowMs: number = Date.now()) =>
  listUsd - holidayOffUsd(skuSlug, nowMs);

/** Second copy stays priced off the regular price, so "save 35%" holds during the offer. */
export const secondCopyFor = (skuSlug: string, unitUsd: number) =>
  secondCopyUsd(unitUsd + holidayOffUsd(skuSlug));
