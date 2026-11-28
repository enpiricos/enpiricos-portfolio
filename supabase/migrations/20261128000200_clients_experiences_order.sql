-- Additive update. No existing projects, profiles or editorial fields are rewritten.
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  description text not null default '',
  website text not null default '' check (website = '' or website ~* '^https?://'),
  logo_url text not null default '',
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  company text not null check (length(btrim(company)) > 0),
  role text not null check (length(btrim(role)) > 0),
  description text not null default '',
  start_date date not null,
  end_date date check (end_date is null or end_date >= start_date),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.clients enable row level security;
alter table public.experiences enable row level security;
grant select on public.clients, public.experiences to anon, authenticated;
grant insert, update, delete on public.clients, public.experiences to authenticated;

drop policy if exists "public can read published clients" on public.clients;
create policy "public can read published clients" on public.clients for select to anon, authenticated using (is_published);
drop policy if exists "admins can manage clients" on public.clients;
create policy "admins can manage clients" on public.clients for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));
drop policy if exists "public can read published experiences" on public.experiences;
create policy "public can read published experiences" on public.experiences for select to anon, authenticated using (is_published);
drop policy if exists "admins can manage experiences" on public.experiences;
create policy "admins can manage experiences" on public.experiences for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

-- Independent arrays avoid rewriting project records or overwriting text drafts.
-- Unknown/deleted IDs are ignored on read; newly created projects append naturally.
alter table public.site_content
  -- Also provision the previous additive presentation options if not installed.
  -- IF NOT EXISTS never resets an existing title or layout choice.
  add column if not exists page_title text not null default 'Eliseu Guimarães — Engenheiro de Software' check (char_length(page_title) <= 160),
  add column if not exists projects_layout text not null default 'list' check (projects_layout in ('list', 'grid')),
  add column if not exists projects_order uuid[] not null default '{}',
  add column if not exists sections_order text[] not null default
    array['apresentacao','conhecimentos','sobre','clientes','projetos','experiencias','processo','contato'];

notify pgrst, 'reload schema';
