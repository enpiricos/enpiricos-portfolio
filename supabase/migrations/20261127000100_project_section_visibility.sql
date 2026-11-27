-- Section visibility is independent from each project's publication status.
alter table public.site_content
  add column if not exists show_projects boolean not null default true;

notify pgrst, 'reload schema';
