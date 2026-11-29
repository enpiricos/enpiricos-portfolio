export const projectGroups = [
  { value: "professional", label: "Produtos e soluções" },
  { value: "academic", label: "Pesquisa e projetos acadêmicos" },
] as const;

export type ProjectGroup = typeof projectGroups[number]["value"];

export function resolveProjectGroup(value: unknown): ProjectGroup {
  return value === "academic" ? "academic" : "professional";
}

export function projectGroupLabel(value: unknown): string {
  return projectGroups.find(group => group.value === resolveProjectGroup(value))!.label;
}

/** Reorder within one group while preserving the other group's saved positions. */
export function reorderProjectGroup<T extends { id?: string; project_group?: string }>(
  projects: readonly T[], group: ProjectGroup, next: readonly T[],
): T[] {
  const previous = projects.filter(project => resolveProjectGroup(project.project_group) === group);
  const ids = new Set(previous.map(project => project.id));
  if (next.length !== previous.length || new Set(next.map(project => project.id)).size !== ids.size
    || next.some(project => !ids.has(project.id) || resolveProjectGroup(project.project_group) !== group)) {
    throw new Error("A ordem do grupo de projetos é inválida.");
  }
  let index = 0;
  return projects.map(project => resolveProjectGroup(project.project_group) === group ? next[index++] : project);
}
