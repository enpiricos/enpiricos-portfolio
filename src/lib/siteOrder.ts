export const sectionLabels = {
  apresentacao: "Apresentação", conhecimentos: "Conhecimentos", sobre: "Sobre", formacao: "Formação",
  clientes: "Clientes", projetos: "Projetos", experiencias: "Experiências",
  processo: "Processo", contato: "Contato",
} as const;
export type SectionId = keyof typeof sectionLabels;
export const defaultSectionOrder = Object.keys(sectionLabels) as SectionId[];
export type SiteOrder = { sections_order: SectionId[]; projects_order: string[] };

function uniqueStrings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())))] : [];
}
export function resolveSiteOrder(value?: Record<string, unknown> | null): SiteOrder {
  const known = uniqueStrings(value?.sections_order).filter((id): id is SectionId => Object.hasOwn(sectionLabels, id));
  const sections = [...known, ...defaultSectionOrder.filter(id => !known.includes(id))];
  // Existing saved orders predate this section. Insert it after About without
  // moving any of the other sections or writing the normalized order back.
  if (!known.includes("formacao")) {
    sections.splice(sections.indexOf("formacao"), 1);
    sections.splice(sections.indexOf("sobre") + 1, 0, "formacao");
  }
  return {
    sections_order: sections,
    projects_order: uniqueStrings(value?.projects_order),
  };
}
export function orderProjects<T extends { id?: string }>(projects: readonly T[], ids: readonly string[]): T[] {
  const ranks = new Map(ids.map((id, index) => [id, index]));
  return projects.map((project, index) => ({ project, index })).sort((a, b) =>
    (ranks.get(a.project.id ?? "") ?? Infinity) - (ranks.get(b.project.id ?? "") ?? Infinity) || a.index - b.index,
  ).map(entry => entry.project);
}
export function moveItem<T>(items: readonly T[], index: number, direction: -1 | 1): T[] {
  const next = [...items];
  const target = index + direction;
  if (index >= 0 && index < next.length && target >= 0 && target < next.length) [next[index], next[target]] = [next[target], next[index]];
  return next;
}
