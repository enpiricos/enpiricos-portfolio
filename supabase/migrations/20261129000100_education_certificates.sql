-- Add education and certificates without creating examples or rewriting saved data.
create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'education' check (kind in ('education', 'certification')),
  title text not null check (char_length(title) <= 180 and title ~ '[^[:space:]]'),
  institution text not null check (char_length(institution) <= 180 and institution ~ '[^[:space:]]'),
  description text not null default '' check (char_length(description) <= 1200),
  year integer check (year between 1900 and 2200),
  logo_url text not null default ''
    check (char_length(logo_url) <= 2048 and (logo_url = '' or logo_url ~* '^https?://')),
  certificate_url text not null default ''
    check (char_length(certificate_url) <= 2048 and (certificate_url = '' or certificate_url ~* '^https?://')),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.education enable row level security;

revoke all on public.education from public, anon, authenticated;
grant select on public.education to anon, authenticated;
grant insert, update, delete on public.education to authenticated;

drop policy if exists "public can read published education" on public.education;
create policy "public can read published education" on public.education
  for select to anon, authenticated using (is_published);

drop policy if exists "admins can manage education" on public.education;
create policy "admins can manage education" on public.education
  for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

-- Only future rows receive nine IDs. Existing arrays, including custom orders,
-- stay intact; the frontend inserts a missing formacao immediately after sobre.
alter table public.site_content alter column sections_order set default
  array['apresentacao','conhecimentos','sobre','formacao','clientes','projetos','experiencias','processo','contato'];

-- Logos and certificates reuse profile-assets and its existing storage policies.
notify pgrst, 'reload schema';
