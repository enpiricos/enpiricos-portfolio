// Existing projects keep their text untouched until the selection changes.
// New selections use a JSON string in the existing text column so names with
// commas or middle dots (e.g. IA · Inteligência artificial) round-trip safely.
export function technologyKey(name: string): string {
  return name.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
}

function selectedArray(value: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string")
      ? parsed : null;
  } catch { return null; }
}

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((name) => name.trim()).filter((name) => {
    const key = technologyKey(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function parseProjectStack(value: string | null | undefined): string[] {
  if (!value?.trim()) return [];
  return uniqueNames(selectedArray(value) ?? value.split(/[·,;|\r\n]+/));
}

export function serializeProjectStack(names: string[]): string {
  const selected = uniqueNames(names);
  return selected.length ? JSON.stringify(selected) : "";
}

export function formatProjectStack(value: string | null | undefined): string {
  if (!value) return "";
  const parsed = selectedArray(value);
  return parsed ? uniqueNames(parsed).join(" · ") : value;
}
