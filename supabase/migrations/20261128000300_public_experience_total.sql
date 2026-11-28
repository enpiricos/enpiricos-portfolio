-- Only a single aggregate is public; hidden experience details remain protected
-- by the existing table RLS. No records or visibility flags are rewritten.
create or replace function public.get_experience_total_days()
returns integer
language sql stable security definer
set search_path = ''
as $$
  with valid as (
    select id, start_date as first_day, coalesce(end_date, (now() at time zone 'UTC')::date) as last_day
    from public.experiences
    where start_date <= (now() at time zone 'UTC')::date
      and coalesce(end_date, (now() at time zone 'UTC')::date) between start_date and (now() at time zone 'UTC')::date
  ), preceding as (
    select *, max(last_day) over (order by first_day, last_day, id rows between unbounded preceding and 1 preceding) as previous_end
    from valid
  ), islands as (
    select *, sum(case when previous_end is null or first_day > previous_end + 1 then 1 else 0 end)
      over (order by first_day, last_day, id rows unbounded preceding) as island
    from preceding
  ), merged as (
    select min(first_day) as first_day, max(last_day) as last_day from islands group by island
  )
  select coalesce(sum(last_day - first_day + 1), 0)::integer from merged;
$$;

revoke all on function public.get_experience_total_days() from public;
grant execute on function public.get_experience_total_days() to anon, authenticated;
notify pgrst, 'reload schema';
