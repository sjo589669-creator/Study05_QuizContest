-- 수정: 문항별 선택지 순서 섞기(공고 2.2-7). db/schema.sql의 qz_start_attempt와 같은 내용.
-- 이미 schema.sql을 실행한 Supabase에 이 함수만 다시 만들 때 SQL Editor에서 실행함.
create or replace function public.qz_start_attempt(p_contest_id bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.qz_contests; n int; a_id bigint; q_order bigint[]; c_orders jsonb;
begin
  if public.qz__my_role() is distinct from 'player' then
    raise exception '막힘: 응시자만 응시할 수 있음' using errcode = '42501';
  end if;
  select * into c from public.qz_contests where id = p_contest_id;
  if not found then raise exception '막힘: 대회가 없음'; end if;
  if exists (select 1 from public.qz_attempts where contest_id = p_contest_id and player_id = auth.uid()) then
    raise exception '막힘: 이미 응시함' using errcode = '42501';
  end if;
  if now() < c.starts_at or now() > c.ends_at then
    raise exception '막힘: 시작 시각과 종료 시각 사이에만 응시를 시작할 수 있음';
  end if;
  select count(*) into n from public.qz_questions where contest_id = p_contest_id and approved;
  if n < 5 or n > 20 then
    raise exception '막힘: 승인한 문항이 5개 이상 20개 이하일 때만 응시할 수 있음';
  end if;
  -- 응시자마다 문항 순서와 선택지 순서를 섞음 (공고 2.2-7)
  select array_agg(id order by random()) into q_order
    from public.qz_questions where contest_id = p_contest_id and approved;
  -- 선택지 순서는 문항마다 따로 섞음. 하위 쿼리가 qid를 참조해야 문항(행)마다 다시 계산됨.
  -- (참조가 없으면 Postgres가 한 번만 계산해 모든 문항에 같은 순서를 씀: 커밋 ba22fbb에서 재현)
  select jsonb_object_agg(qid::text,
           (select jsonb_agg(k order by random()) from generate_series(1, 4) as k where qid is not null))
    into c_orders from unnest(q_order) as qid;
  insert into public.qz_attempts(contest_id, player_id, question_order, choice_orders)
  values (p_contest_id, auth.uid(), q_order, c_orders) returning id into a_id;
  return a_id;
end $$;

revoke all on function public.qz_start_attempt(bigint) from public, anon, authenticated;
grant execute on function public.qz_start_attempt(bigint) to authenticated;
