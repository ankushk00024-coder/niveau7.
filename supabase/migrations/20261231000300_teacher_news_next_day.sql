-- "Meet a teacher": a teacher who goes live today is announced from tomorrow. Messages go out 10:00–19:59 in each learner's own time and a
-- teacher's turn ends at midnight in Toronto, so someone going live in the evening was announced to almost nobody.
do $$
declare fn regprocedure := 'public.teacher_news_claim(integer, boolean)'; d text := pg_get_functiondef(fn);
  a text := $a$where x.status = 'live' and x.photo_path is not null and not exists$a$;
  b text := $b$where x.status = 'live' and x.photo_path is not null and (x.published_at is null or (x.published_at at time zone 'America/Toronto')::date < d) and not exists$b$;
begin
  if position(b in d) > 0 then return; end if; -- already done
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'teacher_news_claim changed: check by hand'; end if;
  execute replace(d, a, b);
end $$;
