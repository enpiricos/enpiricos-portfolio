export type ExperienceMilestone = {
  start_year: number;
  end_year: number;
  is_current: boolean;
  summary: string;
};

/** Accept only public years and a short summary; discard all other response fields. */
export function resolveExperienceMilestones(input: unknown): ExperienceMilestone[] {
  if (!Array.isArray(input)) return [];
  const currentYear = new Date().getUTCFullYear();
  const validYear = (value: unknown): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= currentYear;
  const seen = new Set<string>();
  const milestones: ExperienceMilestone[] = [];
  for (const value of input) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const { start_year, end_year, is_current, summary: rawSummary } = value as Record<string, unknown>;
    if (!validYear(start_year) || !validYear(end_year) || end_year < start_year || typeof is_current !== "boolean") continue;
    const summary = typeof rawSummary === "string" ? Array.from(rawSummary).slice(0, 220).join("") : "";
    const key = JSON.stringify([start_year, end_year, is_current, summary]);
    if (seen.has(key)) continue;
    seen.add(key);
    milestones.push({ start_year, end_year, is_current, summary });
  }
  return milestones.sort((a, b) => a.start_year - b.start_year || a.end_year - b.end_year || Number(a.is_current) - Number(b.is_current) || a.summary.localeCompare(b.summary));
}
