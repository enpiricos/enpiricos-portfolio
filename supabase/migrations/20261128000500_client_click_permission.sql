-- Opening a client's website is an explicit admin choice, independent of visibility.
-- Existing names, logos, URLs and publication flags are not rewritten.
alter table public.clients
  add column if not exists allow_click boolean not null default false;

notify pgrst, 'reload schema';
