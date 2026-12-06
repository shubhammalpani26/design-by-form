export const AU_SAVED_PREVIEW_TTL_MS = 48 * 60 * 60 * 1000;
export const AU_PREVIEW_REMINDER_DELAY_MS = 24 * 60 * 60 * 1000;

export function auSavedPreviewExpired(savedAt: Date, now = new Date()): boolean {
  return now.getTime() - savedAt.getTime() >= AU_SAVED_PREVIEW_TTL_MS;
}

export function auPreviewReminderDueAt(savedAt: Date): Date {
  return new Date(savedAt.getTime() + AU_PREVIEW_REMINDER_DELAY_MS);
}
