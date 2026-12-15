/** Limits remain enforced; an unsuccessful revision must never abandon a good preview. */
export function previewRecovery(message: string, hasPreview: boolean) {
  const signIn = /sign in to keep/i.test(message);
  const limit = signIn || /free previews|PREVIEW_LIMIT|too many previews/i.test(message);
  const rejected = limit || /find a pet|no pet|can't use|cannot use|explicit|not allowed/i.test(message);
  const keptPreviewMessage = limit
    ? "You've reached your free preview allowance. Your last preview is still selected — buy it below, or sign in to make more changes."
    : "That change couldn't be made. Your last preview is still selected — you can buy it below or try another change.";
  return { signIn, limit, rejected, keptPreviewMessage, redirect: signIn && !hasPreview,
    reason: signIn ? "signin_required" : limit ? "preview_limit" : rejected ? "photo_rejected" : "render_unavailable" };
}