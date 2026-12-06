export const AU_PRICES_CENTS = {
  framedPrint: 8900,
  mug: 3495,
  sculpture: 13900,
} as const;

export const AU_FRAME_COLORS = ["black", "white", "oak"] as const;
export type AuFrameColor = typeof AU_FRAME_COLORS[number];

export interface AuOrderSelection {
  printQuantity: number;
  mugQuantity: number;
  sculptureAdded: boolean;
}

const quantity = (value: number) => {
  if (!Number.isInteger(value) || value < 0 || value > 10) throw new Error("Quantities must be between 0 and 10.");
  return value;
};

/** Server truth for every AU charge. No browser-supplied prices or currency conversion. */
export function priceAuOrder(selection: AuOrderSelection) {
  const printQuantity = quantity(selection.printQuantity);
  const mugQuantity = quantity(selection.mugQuantity);
  if (printQuantity + mugQuantity < 1) throw new Error("Choose a framed print or mug first.");
  const printCents = printQuantity * AU_PRICES_CENTS.framedPrint;
  const mugCents = mugQuantity * AU_PRICES_CENTS.mug;
  const sculptureCents = selection.sculptureAdded ? AU_PRICES_CENTS.sculpture : 0;
  const totalCents = printCents + mugCents + sculptureCents;
  return {
    printQuantity,
    mugQuantity,
    sculptureAdded: selection.sculptureAdded,
    printCents,
    mugCents,
    sculptureCents,
    totalCents,
    totalAud: totalCents / 100,
    currency: "AUD" as const,
  };
}

function sydneyDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** Seven Monday–Friday working days after design approval, on the Sydney calendar. */
export function auDispatchEstimate(approvedAt: Date): string {
  if (Number.isNaN(approvedAt.getTime())) throw new Error("Invalid approval date.");
  const p = sydneyDateParts(approvedAt);
  const cursor = new Date(Date.UTC(p.year, p.month - 1, p.day));
  let workingDays = 0;
  while (workingDays < 7) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) workingDays += 1;
  }
  return cursor.toISOString().slice(0, 10);
}

export function formatAuDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Australia/Sydney",
  }).format(new Date(`${isoDate}T00:00:00+11:00`));
}

export function formatAud(amount: number): string {
  return `A$${amount.toFixed(2).replace(/\.00$/, "")}`;
}

export function validAuPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  return /^(?:61|0)?[23478]\d{8}$/.test(digits);
}

export function validAuPhoneWhenProvided(raw: string): boolean {
  return !raw.trim() || validAuPhone(raw);
}

export function auPhoneInternational(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^(?:61|0)/, "");
  return `+61${digits}`;
}

export function validAuPostcode(raw: string): boolean {
  return /^\d{4}$/.test(raw.trim());
}

export const AU_STATE_CODES = new Set(["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"]);
