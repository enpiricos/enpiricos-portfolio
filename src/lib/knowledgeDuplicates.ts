import { canonicalTechnologyName } from "../components/TechnologyIcon";

export type KnowledgeIdentity = {
  id?: string;
  name?: string | null;
  icon?: string | null;
  icon_name?: string | null;
  icon_url?: string | null;
};

function textKey(value: string): string {
  // Preserve punctuation: C++, C# and C are distinct knowledge names.
  return value.trim().normalize("NFD").replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR").replace(/\s+/gu, " ");
}

function nameKey(value: string | null | undefined): string {
  const name = value?.trim() || "";
  return name ? textKey(canonicalTechnologyName(name) ?? name) : "";
}

function iconKey(value: KnowledgeIdentity): string {
  // Keep legacy tools.icon and the public renderer's name fallback compatible.
  return nameKey(value.icon_name?.trim() || value.icon?.trim() || value.name);
}

function artworkKey(value: KnowledgeIdentity): string {
  // Match the renderer's precedence. Different upload URLs remain different;
  // this does not compare file bytes or strip URL path/query information.
  const url = value.icon_url?.trim();
  if (url) return `url:${url}`;
  const icon = iconKey(value);
  return icon ? `icon:${icon}` : "";
}

function sameIdentity(left: KnowledgeIdentity, right: KnowledgeIdentity): boolean {
  return nameKey(left.name) === nameKey(right.name)
    && iconKey(left) === iconKey(right)
    && (left.icon_url?.trim() || "") === (right.icon_url?.trim() || "");
}

/** Application preflight only; separate clients can race between read and write. */
export function findKnowledgeDuplicate<T extends KnowledgeIdentity>(
  draft: KnowledgeIdentity,
  records: readonly T[],
  editingId?: string | null,
): T | undefined {
  const own = editingId ? records.find(record => record.id === editingId) : undefined;
  // Existing duplicates are preserved. Category/visibility edits stay possible.
  if (own && sameIdentity(draft, own)) return undefined;

  const name = nameKey(draft.name);
  const artwork = artworkKey(draft);
  return records.find(record => {
    if (editingId && record.id === editingId) return false;
    const otherName = nameKey(record.name);
    if (name && otherName) return name === otherName;
    // A nameless entry is identified by its selected icon or image URL.
    // Two real, distinct names can share the same brand or generic symbol.
    return Boolean(artwork && artwork === artworkKey(record));
  });
}
