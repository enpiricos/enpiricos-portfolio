-- Separate academic work from products and business solutions without changing
-- categories, visibility, project order, or any existing content.
alter table public.projects
  add column if not exists project_group text not null default 'professional';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.projects'::regclass
      and conname = 'projects_project_group_check'
  ) then
    alter table public.projects add constraint projects_project_group_check
      check (project_group in ('professional', 'academic'));
  end if;
end $$;

notify pgrst, 'reload schema';
