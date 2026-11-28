-- Additive only: keep all existing content, project records and visibility.
alter table public.site_content
  add column if not exists page_title text not null
    default 'Eliseu Guimarães — Engenheiro de Software'
    check (char_length(page_title) <= 160),
  add column if not exists projects_layout text not null default 'list'
    check (projects_layout in ('list', 'grid'));

notify pgrst, 'reload schema';
