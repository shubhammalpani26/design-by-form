export interface GuestRevisionPreview {
  sku_slug: string;
  ip_hash: string | null;
  user_id: string | null;
  preview_image_url: string | null;
}

/**
 * A guest revision is tied to a real, completed preview from the same network
 * and product. It must not become a way to revise somebody else's preview or
 * skip the initial-render allowance with an arbitrary id.
 */
export function isExistingGuestRevision(
  parent: GuestRevisionPreview | null,
  skuSlug: string,
  ipHash: string,
): boolean {
  return Boolean(
    parent &&
    parent.user_id === null &&
    parent.ip_hash === ipHash &&
    parent.sku_slug === skuSlug &&
    parent.preview_image_url,
  );
}

/** Revisions consume no additional initial-preview slot. */
export function guestPreviewsRemaining(used: number, revision: boolean): number {
  return Math.max(0, 2 - used - (revision ? 0 : 1));
}
