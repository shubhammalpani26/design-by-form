/** Product pages show reviews at or above this rating; /reviews shows all approved ones. */
export const PRODUCT_PAGE_MIN_RATING = 4;

/** Disclosure shown beside a review from someone who was given their piece free. */
export const COMPLIMENTARY_NOTE = "Received a complimentary piece";

export const showsOnProductPage = (r: { status?: string; rating: number }) =>
  (r.status === undefined || r.status === "approved") && r.rating >= PRODUCT_PAGE_MIN_RATING;

export const reviewDisclosure = (r: { complimentary?: boolean | null }) =>
  r.complimentary ? COMPLIMENTARY_NOTE : null;
