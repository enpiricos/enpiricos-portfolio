export type Education = {
  id: string;
  kind: "education" | "certification";
  title: string;
  institution: string;
  description: string;
  year: number | null;
  logo_url: string;
  certificate_url: string;
  is_published: boolean;
  created_at?: string;
};

export const educationLimits = { title: 180, institution: 180, description: 1200, url: 2048, minYear: 1900, maxYear: 2200 } as const;

/** Public links may only open an absolute HTTP(S) address without credentials. */
export function safeEducationUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > educationLimits.url || /[\u0000-\u0020\u007f]/u.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function isEducation(value: unknown): value is Education {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === "string" && Boolean(row.id.trim())
    && (row.kind === "education" || row.kind === "certification")
    && typeof row.title === "string" && Boolean(row.title.trim()) && row.title.length <= educationLimits.title
    && typeof row.institution === "string" && Boolean(row.institution.trim()) && row.institution.length <= educationLimits.institution
    && typeof row.description === "string" && row.description.length <= educationLimits.description
    && (row.year === null || (typeof row.year === "number" && Number.isInteger(row.year) && row.year >= educationLimits.minYear && row.year <= educationLimits.maxYear))
    && typeof row.logo_url === "string" && typeof row.certificate_url === "string"
    && typeof row.is_published === "boolean";
}
