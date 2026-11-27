-- Execute this migration on the same Supabase project used by Vercel.
-- This is the historical first migration (version 20261120). Keep its version.
-- Bootstrap a fresh Preview as well as a project initialized with schema.sql.
create extension if not exists pgcrypto;
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  eyebrow text not null default '',
  description text not null default '',
  stack text not null default '',
  href text not null default '',
  tone text not null default 'blue' check (tone in ('blue', 'black', 'white')),
  sort_order integer not null default 10,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.site_profile (
  id text primary key default 'main',
  full_name text not null default '',
  role text not null default '',
  bio text not null default '',
  contact_email text not null default '',
  phone text not null default '',
  address text not null default '',
  cnpj text not null default '',
  github_url text not null default '',
  linkedin_url text not null default '',
  instagram_url text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
alter table public.projects enable row level security;
alter table public.site_profile enable row level security;
grant usage on schema public to anon, authenticated;
grant select on public.admin_users to authenticated;
grant select on public.projects, public.site_profile to anon, authenticated;
grant insert, update, delete on public.projects, public.site_profile to authenticated;
drop policy if exists "admins can read their authorization" on public.admin_users;
drop policy if exists "published projects are public" on public.projects;
drop policy if exists "admins can manage projects" on public.projects;
drop policy if exists "public can read profile" on public.site_profile;
drop policy if exists "admins can manage profile" on public.site_profile;
create policy "admins can read their authorization" on public.admin_users for select to authenticated using (user_id = auth.uid());
create policy "published projects are public" on public.projects for select to anon, authenticated using (is_published = true);
create policy "admins can manage projects" on public.projects for all to authenticated using (exists (select 1 from public.admin_users where user_id = auth.uid())) with check (exists (select 1 from public.admin_users where user_id = auth.uid()));
create policy "public can read profile" on public.site_profile for select to anon, authenticated using (id = 'main');
create policy "admins can manage profile" on public.site_profile for all to authenticated using (exists (select 1 from public.admin_users where user_id = auth.uid())) with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

alter table public.site_profile add column if not exists avatar_url text not null default '';
alter table public.site_profile add column if not exists hero_kicker text not null default '';
alter table public.site_profile alter column hero_kicker set default '';
alter table public.site_profile add column if not exists hero_title text not null default 'Ideias fortes merecem tecnologia.';
alter table public.site_profile add column if not exists hero_lede text not null default 'Eu construo produtos digitais que conectam estratégia, engenharia e pessoas.';
alter table public.site_profile add column if not exists about_title text not null default 'Engenharia com visão de produto.';
alter table public.site_profile add column if not exists about_text_one text not null default '';
alter table public.site_profile add column if not exists about_text_two text not null default '';
alter table public.site_profile add column if not exists process_title text not null default 'Clareza antes do código.';
alter table public.site_profile add column if not exists process_text text not null default 'Um processo simples para transformar problemas complexos em produtos que funcionam.';
alter table public.site_profile add column if not exists contact_title text not null default 'Tem uma ideia? Vamos tirar do papel.';
alter table public.site_profile add column if not exists contact_text text not null default 'Conte o que você está construindo e vamos pensar juntos nos próximos passos.';

create table if not exists public.tools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Ferramenta',
  icon text not null default '✦',
  sort_order integer not null default 10,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.tools enable row level security;
grant select on public.tools to anon, authenticated;
grant insert, update, delete on public.tools to authenticated;

drop policy if exists "published tools are public" on public.tools;
drop policy if exists "admins can manage tools" on public.tools;
create policy "published tools are public" on public.tools for select to anon, authenticated using (is_published = true);
create policy "admins can manage tools" on public.tools for all to authenticated using (exists (select 1 from public.admin_users where user_id = auth.uid())) with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

insert into public.site_profile (id, full_name, role, contact_email, github_url, hero_kicker, hero_title, hero_lede, about_title, about_text_one, about_text_two, process_title, process_text, contact_title, contact_text)
values ('main', 'Eliseu Rodrigues Guimarães Costa', 'Engenheiro de software', '', 'https://github.com/enpiricos', '', 'Ideias fortes merecem tecnologia.', 'Eu construo produtos digitais que conectam estratégia, engenharia e pessoas.', 'Engenharia com visão de produto.', 'Sou Eliseu, engenheiro de software. Trabalho na interseção entre tecnologia, produto e pessoas para transformar problemas complexos em experiências simples.', 'Do primeiro esboço ao deploy, penso em sistemas que fazem sentido para quem usa e para quem mantém. Código é ferramenta; impacto é o objetivo.', 'Clareza antes do código.', 'Um processo simples para transformar problemas complexos em produtos que funcionam.', 'Tem uma ideia? Vamos tirar do papel.', 'Conte o que você está construindo e vamos pensar juntos nos próximos passos.')
on conflict (id) do nothing;

insert into storage.buckets (id, name, public) values ('profile-assets', 'profile-assets', true) on conflict (id) do nothing;
drop policy if exists "public can read profile assets" on storage.objects;
drop policy if exists "admins can upload profile assets" on storage.objects;
drop policy if exists "admins can update profile assets" on storage.objects;
drop policy if exists "admins can delete profile assets" on storage.objects;
create policy "public can read profile assets" on storage.objects for select to anon, authenticated using (bucket_id = 'profile-assets');
create policy "admins can upload profile assets" on storage.objects for insert to authenticated with check (bucket_id = 'profile-assets' and exists (select 1 from public.admin_users where user_id = auth.uid()));
create policy "admins can update profile assets" on storage.objects for update to authenticated using (bucket_id = 'profile-assets' and exists (select 1 from public.admin_users where user_id = auth.uid()));
create policy "admins can delete profile assets" on storage.objects for delete to authenticated using (bucket_id = 'profile-assets' and exists (select 1 from public.admin_users where user_id = auth.uid()));
