-- 리뷰(docs/reviews/2026-12-11-code-reviewer.md) 반영: F1 자료 변경 시 근거 없는 승인 취소, F2 응시 화면에 위치 번호만, qz_submit uid 검사
-- db/schema.sql의 같은 함수와 같은 내용. SQL Editor에서 실행. 진행 중인 응시가 없을 때 실행할 것(F2는 제출 값의 뜻이 바뀜)
create or replace function public.qz_save_source(p_contest_id bigint, p_text text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.qz_contests;
begin
  c := public.qz__own_contest(p_contest_id);
  perform public.qz__before_start(c);
  update public.qz_contests set source_text = coalesce(p_text, '') where id = p_contest_id;
  -- 자료가 바뀌면, 근거 문장이 새 자료에 없는 승인 문항은 다시 초안으로 돌림(공고 2.5-3. 리뷰 F1)
  update public.qz_questions set approved = false
   where contest_id = p_contest_id and approved
     and (btrim(evidence) = '' or position(btrim(evidence) in coalesce(p_text, '')) = 0);
end $$;

create or replace function public.qz_attempt_view(p_contest_id bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a public.qz_attempts; qs jsonb;
begin
  if auth.uid() is null then raise exception '막힘: 로그인이 필요함' using errcode = '42501'; end if;
  select * into a from public.qz_attempts where contest_id = p_contest_id and player_id = auth.uid();
  if not found then return null; end if;
  select jsonb_agg(jsonb_build_object(
           'question_id', q.id,
           'body', q.body,
           -- no는 화면에 보이는 위치(1~4). 섞기 전 번호는 브라우저로 보내지 않음(리뷰 F2)
           'choices', (select jsonb_agg(jsonb_build_object('no', o.ord::int, 'text', q.choices[(o.v)::int]) order by o.ord)
                       from jsonb_array_elements_text(a.choice_orders -> q.id::text) with ordinality as o(v, ord))
         ) order by t.ord)
    into qs
    from unnest(a.question_order) with ordinality as t(qid, ord)
    join public.qz_questions q on q.id = t.qid;
  return jsonb_build_object(
    'attempt_id', a.id,
    'started_at', a.started_at,
    'submitted_at', a.submitted_at,
    'deadline', a.started_at + interval '300 seconds',
    'server_now', now(),
    'leave_count', a.leave_count,
    'score', a.score,
    'is_late', a.is_late,
    'questions', coalesce(qs, '[]'::jsonb));
end $$;

create or replace function public.qz_submit(p_attempt_id bigint, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.qz_attempts; late boolean; s integer;
begin
  select * into a from public.qz_attempts where id = p_attempt_id for update;
  if auth.uid() is null or not found or a.player_id <> auth.uid() then
    raise exception '막힘: 자기 응시가 아님' using errcode = '42501';
  end if;
  if a.submitted_at is not null then
    raise exception '막힘: 이미 냈음' using errcode = '42501';
  end if;
  insert into public.qz_responses(attempt_id, question_id, choice)
  select a.id, (e.key)::bigint,
         ((a.choice_orders -> e.key) ->> ((e.value #>> '{}')::int - 1))::smallint
    from jsonb_each(coalesce(p_answers, '{}'::jsonb)) as e
   where e.key ~ '^[0-9]+$' and (e.key)::bigint = any(a.question_order)
     and (e.value #>> '{}') in ('1', '2', '3', '4');
  late := now() > a.started_at + interval '300 seconds';
  if late then
    s := 0;
  else
    select count(*) into s from public.qz_responses r
      join public.qz_questions q on q.id = r.question_id
     where r.attempt_id = a.id and r.choice = q.correct_choice;
  end if;
  update public.qz_attempts set submitted_at = now(), is_late = late, score = s where id = a.id;
  return jsonb_build_object('score', s, 'is_late', late);
end $$;

revoke all on function public.qz_save_source(bigint, text), public.qz_attempt_view(bigint), public.qz_submit(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.qz_save_source(bigint, text), public.qz_attempt_view(bigint), public.qz_submit(bigint, jsonb) to authenticated;
