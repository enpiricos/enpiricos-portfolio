export type ExperiencePeriod = {
  start_date: string;
  end_date: string | null;
  is_published: boolean;
};

const DAY_MS = 86_400_000;
const YEAR_DAYS = 365.2425;
const MONTH_DAYS = YEAR_DAYS / 12;

/** Calendar dates stay in UTC, including near midnight in Brazilian time. */
export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Reject rolled-over dates (e.g. February 30) and partial date strings. */
export function dateDay(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) return null;
  return timestamp / DAY_MS;
}

/** Both endpoints are included; null means today. Future endpoints are invalid. */
export function experienceInterval(period: ExperiencePeriod, today = utcToday()): [number, number] | null {
  const current = dateDay(today);
  const start = dateDay(period.start_date);
  const end = period.end_date === null ? current : dateDay(period.end_date);
  if (current === null || start === null || end === null || start > end || start > current || end > current) return null;
  return [start, end + 1]; // Half-open representation of the inclusive dates.
}

export function formatExperienceDate(value: string): string {
  return dateDay(value) === null ? "Data inválida" : value.split("-").reverse().join("/");
}

export type ExperienceDuration = {
  totalDays: number;
  years: number;
  months: number;
  days: number;
  label: string;
};

/** Union of published intervals: concurrent work never multiplies elapsed time.
 * Days are exact; display years/months use the Gregorian mean 365.2425 / 12.
 */
export function experienceDuration(periods: readonly ExperiencePeriod[], today = utcToday()): ExperienceDuration {
  const intervals = periods.flatMap(period => {
    const interval = period.is_published === true ? experienceInterval(period, today) : null;
    return interval ? [interval] : [];
  }).sort((a, b) => a[0] - b[0]);
  let totalDays = 0;
  let merged: [number, number] | null = null;
  for (const [start, end] of intervals) {
    if (merged && start <= merged[1]) merged[1] = Math.max(merged[1], end);
    else {
      if (merged) totalDays += merged[1] - merged[0];
      merged = [start, end];
    }
  }
  if (merged) totalDays += merged[1] - merged[0];
  return formatExperienceDuration(totalDays);
}

/** Format a server-computed total without receiving private experience rows. */
export function formatExperienceDuration(value: number): ExperienceDuration {
  const totalDays = Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const years = Math.floor(totalDays / YEAR_DAYS);
  const months = Math.floor((totalDays - years * YEAR_DAYS) / MONTH_DAYS);
  const days = Math.floor(totalDays - years * YEAR_DAYS - months * MONTH_DAYS);
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const label = years > 0
    ? `${plural(years, "ano", "anos")} e ${plural(months, "mês", "meses")}`
    : months > 0
      ? `${plural(months, "mês", "meses")}${days ? ` e ${plural(days, "dia", "dias")}` : ""}`
      : plural(totalDays, "dia", "dias");
  return { totalDays, years, months, days, label };
}
