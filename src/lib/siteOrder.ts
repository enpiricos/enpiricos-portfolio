export const sectionLabels = {
  apresentacao: "Apresentação", conhecimentos: "Conhecimentos", sobre: "Sobre",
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
  return {
    sections_order: [...known, ...defaultSectionOrder.filter(id => !known.includes(id))],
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
