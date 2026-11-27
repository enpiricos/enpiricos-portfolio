update public.site_content
set hero_kicker = ''
where id = 'main'
  and lower(btrim(hero_kicker)) = lower('Engenheiro de software · Rio de Janeiro');

notify pgrst, 'reload schema';
