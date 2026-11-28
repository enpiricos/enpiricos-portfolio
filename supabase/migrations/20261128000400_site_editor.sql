-- Add the editor data without rewriting existing content or saved process steps.
alter table public.site_content
  add column if not exists process_steps jsonb not null default '[
    {"id":"diagnostico","title":"Diagnóstico","icon":"search","is_published":true,"text":"Entender quem usa, mapear o fluxo atual e identificar os dados e sistemas envolvidos.","delivery":"Problema definido e requisitos mapeados."},
    {"id":"planejamento","title":"Planejamento","icon":"clipboard","is_published":true,"text":"Organizar prioridades, delimitar o escopo e definir como cada entrega será validada.","delivery":"Plano de entregas e critérios de aceite."},
    {"id":"construcao","title":"Construção","icon":"code","is_published":true,"text":"Implementar telas, regras e integrações em partes revisáveis, com testes ao longo do desenvolvimento.","delivery":"Versões funcionais para revisão."},
    {"id":"validacao","title":"Validação e evolução","icon":"check","is_published":true,"text":"Conferir os fluxos com quem usa, corrigir os pontos encontrados e priorizar os próximos ajustes.","delivery":"Entrega validada e melhorias priorizadas."}
  ]'::jsonb
  check (case when jsonb_typeof(process_steps) = 'array' then jsonb_array_length(process_steps) <= 12 else false end);

-- Only coarse periods are returned, and only in the absence of valid published
-- experiences. Hidden rows remain protected by the existing table RLS.
create or replace function public.get_experience_milestones()
returns table(start_year integer, end_year integer, is_current boolean, summary text)
language sql stable security definer
set search_path = ''
as $$
  with valid as (
    select start_date, end_date, is_published, description
    from public.experiences
    where start_date <= (now() at time zone 'UTC')::date
      and coalesce(end_date, (now() at time zone 'UTC')::date)
        between start_date and (now() at time zone 'UTC')::date
  )
  select distinct extract(year from start_date)::integer as start_year,
    extract(year from coalesce(end_date, (now() at time zone 'UTC')::date))::integer as end_year,
    end_date is null as is_current,
    left(btrim(description), 220) as summary
  from valid
  where not is_published
    and not exists (select 1 from valid where is_published)
  order by start_year, end_year, is_current, summary;
$$;

revoke all on function public.get_experience_milestones() from public;
grant execute on function public.get_experience_milestones() to anon, authenticated;
notify pgrst, 'reload schema';
