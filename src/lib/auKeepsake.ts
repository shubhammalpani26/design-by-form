export const AU_PRICES = { print: 89, mug: 34.95, sculpture: 139 } as const;
export const AU_STATES = [
  ["NSW", "New South Wales"], ["VIC", "Victoria"], ["QLD", "Queensland"],
  ["WA", "Western Australia"], ["SA", "South Australia"], ["TAS", "Tasmania"],
  ["ACT", "Australian Capital Territory"], ["NT", "Northern Territory"],
] as const;

export function aud(value: number) {
  return `A$${value.toFixed(2)}`;
}

export function auPhoneIsValid(raw: string) {
  return /^(?:61|0)?[23478]\d{8}$/.test(raw.replace(/\D/g, ""));
}

export function auPostcodeIsValid(raw: string) {
  return /^\d{4}$/.test(raw.trim());
}

export function addAuWorkingDays(approvedAt: Date, days = 7) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Sydney", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(approvedAt);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const cursor = new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
  let count = 0;
  while (count < days) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (cursor.getUTCDay() !== 0 && cursor.getUTCDay() !== 6) count += 1;
  }
  return cursor.toISOString().slice(0, 10);
}

export function formatAuDispatch(iso: string) {
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Australia/Sydney",
  }).format(new Date(`${iso}T00:00:00+11:00`));
}
