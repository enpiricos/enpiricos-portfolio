export const DEFAULT_PAGE_TITLE = "Eliseu Guimarães — Engenheiro de Software";
export type ProjectLayout = "list" | "grid";
export type SitePresentation = { page_title: string; projects_layout: ProjectLayout };
export const defaultPresentation: SitePresentation = {
  page_title: DEFAULT_PAGE_TITLE,
  projects_layout: "list",
};

export function resolvePresentation(value: { page_title?: unknown; projects_layout?: unknown } | null | undefined): SitePresentation {
  return {
    page_title: typeof value?.page_title === "string" && value.page_title.trim()
      ? value.page_title.trim() : DEFAULT_PAGE_TITLE,
    projects_layout: value?.projects_layout === "grid" ? "grid" : "list",
  };
}

export const PRESENTATION_CHANGED = "portfolio:presentation-changed";
export function publishPresentation(value: SitePresentation) {
  window.dispatchEvent(new CustomEvent(PRESENTATION_CHANGED, { detail: resolvePresentation(value) }));
}
