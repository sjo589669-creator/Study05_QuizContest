-- 공정한 온라인 퀴즈 대회 웹 앱: DB 정의 (공고 2.7.2~2.7.3, docs/DESIGN.md 2절)
-- Supabase SQL 편집기에서 한 번에 실행함. 다시 실행해도 되도록 함수는 create or replace로 만듦.
-- 표 권한: anon/authenticated에는 아래에 적은 SELECT만 주고 INSERT/UPDATE/DELETE는 주지 않음.
-- 쓰기와 민감한 읽기는 security definer 함수로만 하며, 함수 안에서 auth.uid(), 역할, now()를 검사함.

-- ============================================================
-- 1. 테이블과 제약
-- ============================================================

create table if not exists public.qz_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  role         text not null check (role in ('setter', 'player')),
  created_at   timestamptz not null default now()
);

create table if not exists public.qz_contests (
  id          bigint generated always as identity primary key,
  setter_id   uuid not null references public.qz_profiles(user_id),
  title       text not null check (char_length(btrim(title)) between 1 and 100),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  source_text text not null default '',
  created_at  timestamptz not null default now(),
  -- 대회 길이 6분 이상 24시간 이하 (공고 2.2-3)
  constraint qz_contests_length check (ends_at - starts_at between interval '6 minutes' and interval '24 hours')
);

create table if not exists public.qz_questions (
  id              bigint generated always as identity primary key,
  contest_id      bigint not null references public.qz_contests(id) on delete cascade,
  body            text not null check (char_length(btrim(body)) between 1 and 1000),
  choices         text[] not null check (array_length(choices, 1) = 4),
  correct_choice  smallint not null check (correct_choice between 1 and 4),
  approved        boolean not null default false,
  criterion       text not null default '',
  evidence        text not null default '',
  evidence_source text not null default '',
  origin          text not null default 'manual' check (origin in ('manual', 'ai')),
  created_at      timestamptz not null default now()
);

create table if not exists public.qz_attempts (
  id             bigint generated always as identity primary key,
  contest_id     bigint not null references public.qz_contests(id) on delete cascade,
  player_id      uuid not null references public.qz_profiles(user_id),
  started_at     timestamptz not null default now(),
  submitted_at   timestamptz,
  score          integer,
  is_late        boolean not null default false,
  leave_count    integer not null default 0 check (leave_count >= 0),
  question_order bigint[] not null,
  choice_orders  jsonb not null,
  -- 한 대회에 한 번만 응시 (공고 2.2-4)
  constraint qz_attempts_once unique (contest_id, player_id)
);

create table if not exists public.qz_responses (
  attempt_id  bigint not null references public.qz_attempts(id) on delete cascade,
  question_id bigint not null references public.qz_questions(id) on delete cascade,
  choice      smallint not null check (choice between 1 and 4),
  primary key (attempt_id, question_id)
);

create index if not exists qz_questions_contest_idx on public.qz_questions(contest_id);
create index if not exists qz_attempts_contest_idx  on public.qz_attempts(contest_id);

-- ============================================================
-- 2. 표 권한과 RLS (8장 8.5.1, 8.6.1: 표 권한과 RLS의 두 단계)
-- ============================================================

alter table public.qz_profiles  enable row level security;
alter table public.qz_contests  enable row level security;
alter table public.qz_questions enable row level security;
alter table public.qz_attempts  enable row level security;
alter table public.qz_responses enable row level security;

revoke all on public.qz_profiles, public.qz_contests, public.qz_questions,
              public.qz_attempts, public.qz_responses from anon, authenticated, public;

-- qz_profiles: 로그인한 사용자가 자기 행만 읽음
grant select on public.qz_profiles to authenticated;
drop policy if exists qz_profiles_select_own on public.qz_profiles;
create policy qz_profiles_select_own on public.qz_profiles
  for select to authenticated using (user_id = auth.uid());

-- qz_contests: 누구나 목록을 읽되 자료(source_text) 열은 읽을 수 없음. created_at은 앱이 읽지 않으므로 열어 두지 않음(2026-12-11 Supabase MCP로 변경)
grant select (id, setter_id, title, starts_at, ends_at) on public.qz_contests to anon, authenticated;
drop policy if exists qz_contests_select_all on public.qz_contests;
create policy qz_contests_select_all on public.qz_contests
  for select to anon, authenticated using (true);

-- qz_questions, qz_attempts, qz_responses: 표 권한도 정책도 없음 → 직접 읽기·쓰기 모두 거절

-- ============================================================
-- 3. 내부 도우미 함수 (외부에서 실행 못 함)
-- ============================================================

create or replace function public.qz__my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.qz_profiles where user_id = auth.uid();
$$;

-- 그 대회의 출제자인지 확인하고 대회 행을 돌려줌
create or replace function public.qz__own_contest(p_contest_id bigint)
returns public.qz_contests language plpgsql stable security definer set search_path = public as $$
declare c public.qz_contests;
begin
  if auth.uid() is null then raise exception '막힘: 로그인이 필요함' using errcode = '42501'; end if;
  select * into c from public.qz_contests where id = p_contest_id;
  if not found then raise exception '막힘: 대회가 없음' using errcode = 'P0002'; end if;
  if c.setter_id <> auth.uid() then raise exception '막힘: 자기 대회가 아님' using errcode = '42501'; end if;
  return c;
end $$;

-- 시작 시각이 지났으면 거절 (공고 2.2-3)
create or replace function public.qz__before_start(c public.qz_contests)
returns void language plpgsql stable set search_path = public as $$
begin
  if now() >= c.starts_at then
    raise exception '막힘: 시작 시각이 지난 대회는 고칠 수 없음' using errcode = '42501';
  end if;
end $$;

create or replace function public.qz__check_times(p_starts timestamptz, p_ends timestamptz)
returns void language plpgsql stable set search_path = public as $$
begin
  if p_starts is null or p_ends is null then raise exception '막힘: 시각이 비었음'; end if;
  if p_starts <= now() then raise exception '막힘: 시작 시각은 지금 이후여야 함'; end if;
  if p_ends - p_starts < interval '6 minutes' or p_ends - p_starts > interval '24 hours' then
    raise exception '막힘: 대회 길이는 6분 이상 24시간 이하여야 함';
  end if;
end $$;

-- ============================================================
-- 4. 역할 (공고 2.1)
-- ============================================================

create or replace function public.qz_choose_role(p_role text, p_display_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '막힘: 로그인이 필요함' using errcode = '42501'; end if;
  if p_role not in ('setter', 'player') then raise exception '막힘: 역할은 setter 또는 player'; end if;
  if exists (select 1 from public.qz_profiles where user_id = auth.uid()) then
    raise exception '막힘: 역할은 한 번 정하면 바꿀 수 없음' using errcode = '42501';
  end if;
  insert into public.qz_profiles(user_id, display_name, role)
  values (auth.uid(), btrim(p_display_name), p_role);
end $$;

-- ============================================================
-- 5. 대회와 자료 (공고 2.2-1·3, 2.5-4)
-- ============================================================

create or replace function public.qz_create_contest(p_title text, p_starts timestamptz, p_ends timestamptz)
returns bigint language plpgsql security definer set search_path = public as $$
declare new_id bigint;
begin
  if public.qz__my_role() is distinct from 'setter' then
    raise exception '막힘: 출제자만 대회를 개최할 수 있음' using errcode = '42501';
  end if;
  perform public.qz__check_times(p_starts, p_ends);
  insert into public.qz_contests(setter_id, title, starts_at, ends_at)
  values (auth.uid(), btrim(p_title), p_starts, p_ends) returning id into new_id;
  return new_id;
end $$;

create or replace function public.qz_update_contest(p_contest_id bigint, p_title text, p_starts timestamptz, p_ends timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare c public.qz_contests;
begin
  c := public.qz__own_contest(p_contest_id);
  perform public.qz__before_start(c);
  perform public.qz__check_times(p_starts, p_ends);
  update public.qz_contests set title = btrim(p_title), starts_at = p_starts, ends_at = p_ends
  where id = p_contest_id;
end $$;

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

create or replace function public.qz_get_source(p_contest_id bigint)
returns text language plpgsql stable security definer set search_path = public as $$
declare c public.qz_contests;
begin
  c := public.qz__own_contest(p_contest_id);
  return c.source_text;
end $$;

-- ============================================================
-- 6. 문항과 승인 (공고 2.2-1·2·3, 2.5)
-- ============================================================

create or replace function public.qz_save_question(
  p_contest_id bigint, p_question_id bigint, p_body text, p_choices text[], p_correct smallint,
  p_criterion text, p_evidence text, p_evidence_source text, p_origin text)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.qz_contests; q_id bigint;
begin
  c := public.qz__own_contest(p_contest_id);
  perform public.qz__before_start(c);
  if p_choices is null or array_length(p_choices, 1) <> 4 then raise exception '막힘: 선택지는 4개여야 함'; end if;
  if p_correct is null or p_correct not between 1 and 4 then raise exception '막힘: 정답은 1~4'; end if;
  if p_question_id is null then
    insert into public.qz_questions(contest_id, body, choices, correct_choice, criterion, evidence, evidence_source, origin)
    values (p_contest_id, btrim(p_body), p_choices, p_correct, coalesce(btrim(p_criterion), ''),
            coalesce(btrim(p_evidence), ''), coalesce(btrim(p_evidence_source), ''),
            coalesce(p_origin, 'manual'))
    returning id into q_id;
  else
    -- 고치면 다시 초안이 됨 (공고 2.2-2)
    update public.qz_questions set body = btrim(p_body), choices = p_choices, correct_choice = p_correct,
      criterion = coalesce(btrim(p_criterion), ''), evidence = coalesce(btrim(p_evidence), ''),
      evidence_source = coalesce(btrim(p_evidence_source), ''), approved = false
    where id = p_question_id and contest_id = p_contest_id returning id into q_id;
    if q_id is null then raise exception '막힘: 이 대회의 문항이 아님' using errcode = '42501'; end if;
  end if;
  return q_id;
end $$;

create or replace function public.qz_delete_question(p_question_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare q public.qz_questions; c public.qz_contests;
begin
  select * into q from public.qz_questions where id = p_question_id;
  if not found then raise exception '막힘: 문항이 없음'; end if;
  c := public.qz__own_contest(q.contest_id);
  perform public.qz__before_start(c);
  delete from public.qz_questions where id = p_question_id;
end $$;

create or replace function public.qz_set_approval(p_question_id bigint, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare q public.qz_questions; c public.qz_contests; distinct_count int;
begin
  select * into q from public.qz_questions where id = p_question_id;
  if not found then raise exception '막힘: 문항이 없음'; end if;
  c := public.qz__own_contest(q.contest_id);
  perform public.qz__before_start(c);
  if p_approve then
    -- 조건 1: 최상급 표현이 있으면 판단 기준 (공고 2.5-3)
    if (q.body || ' ' || array_to_string(q.choices, ' ')) ~ '(가장|최초|최고|제일|최대|최소)'
       and btrim(q.criterion) = '' then
      raise exception '막힘: 최상급 표현이 있어 판단 기준이 필요함';
    end if;
    -- 조건 2: 근거 문장이 자료 안에 그대로 있어야 함
    if btrim(q.evidence) = '' or position(btrim(q.evidence) in c.source_text) = 0 then
      raise exception '막힘: 근거 문장이 대회의 자료에 없음';
    end if;
    -- 조건 3: 근거의 출처
    if btrim(q.evidence_source) = '' then
      raise exception '막힘: 근거의 출처가 비었음';
    end if;
    -- 조건 4: 선택지 4개가 서로 다름
    select count(distinct btrim(x)) into distinct_count from unnest(q.choices) as x where btrim(x) <> '';
    if distinct_count <> 4 then
      raise exception '막힘: 선택지 4개가 서로 달라야 함';
    end if;
  end if;
  update public.qz_questions set approved = p_approve where id = p_question_id;
end $$;

create or replace function public.qz_setter_questions(p_contest_id bigint)
returns setof public.qz_questions language plpgsql stable security definer set search_path = public as $$
begin
  perform public.qz__own_contest(p_contest_id);
  return query select * from public.qz_questions where contest_id = p_contest_id order by id;
end $$;

-- ============================================================
-- 7. 응시 (공고 2.2-3~8)
-- ============================================================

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

-- 내 응시의 상태와 문항(정답 없이, 섞인 순서). 제한 시간이 지나도 문항이 남음 (공고 2.2-5)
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

create or replace function public.qz_record_leave(p_attempt_id bigint)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.qz_attempts set leave_count = leave_count + 1
   where id = p_attempt_id and player_id = auth.uid() and submitted_at is null
   returning leave_count into n;
  if n is null then raise exception '막힘: 기록할 수 있는 응시가 아님' using errcode = '42501'; end if;
  return n;
end $$;

-- 답안 제출. p_answers 예: {"12": 3, "15": 1} (문항 id → 화면에 보인 위치 1~4). 저장은 섞기 전 번호로 바꿔서 함(리뷰 F2)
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

-- 내 답안. 정답은 정답 공개 시각(종료 + 제한 시간) 뒤에만 (공고 2.3-1·2)
create or replace function public.qz_my_answers(p_contest_id bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a public.qz_attempts; c public.qz_contests; revealed boolean; v_rows jsonb;
begin
  if auth.uid() is null then raise exception '막힘: 로그인이 필요함' using errcode = '42501'; end if;
  select * into c from public.qz_contests where id = p_contest_id;
  select * into a from public.qz_attempts where contest_id = p_contest_id and player_id = auth.uid();
  if not found then return null; end if;
  revealed := now() >= c.ends_at + interval '300 seconds';
  select jsonb_agg(jsonb_build_object(
           'body', q.body,
           'my_choice_text', case when r.choice is null then null else q.choices[r.choice] end,
           'correct_choice_text', case when revealed then q.choices[q.correct_choice] else null end
         ) order by t.ord)
    into v_rows
    from unnest(a.question_order) with ordinality as t(qid, ord)
    join public.qz_questions q on q.id = t.qid
    left join public.qz_responses r on r.attempt_id = a.id and r.question_id = q.id;
  return jsonb_build_object(
    'submitted', a.submitted_at is not null,
    'score', a.score,
    'is_late', a.is_late,
    'revealed', revealed,
    'reveal_at', c.ends_at + interval '300 seconds',
    'rows', case when a.submitted_at is null then '[]'::jsonb else coalesce(v_rows, '[]'::jsonb) end);
end $$;

-- 순위표: 제한 시간 안에 제출한 응시만 (공고 2.3-4)
create or replace function public.qz_leaderboard(p_contest_id bigint)
returns table(rank bigint, display_name text, score integer, elapsed integer)
language sql stable security definer set search_path = public as $$
  select rank() over (order by x.score desc, x.elapsed asc), x.display_name, x.score, x.elapsed
    from (select p.display_name, a.score,
                 floor(extract(epoch from (a.submitted_at - a.started_at)))::integer as elapsed
            from public.qz_attempts a join public.qz_profiles p on p.user_id = a.player_id
           where a.contest_id = p_contest_id and a.submitted_at is not null and not a.is_late) x
   order by 1, 4;
$$;

-- 출제자의 응시 목록 (공고 2.2-8)
create or replace function public.qz_contest_attempts(p_contest_id bigint)
returns table(display_name text, started_at timestamptz, submitted_at timestamptz, is_late boolean, leave_count integer)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.qz__own_contest(p_contest_id);
  return query select p.display_name, a.started_at, a.submitted_at, a.is_late, a.leave_count
    from public.qz_attempts a join public.qz_profiles p on p.user_id = a.player_id
   where a.contest_id = p_contest_id order by a.started_at;
end $$;

-- ============================================================
-- 8. 함수 실행 권한
-- ============================================================

revoke all on function
  public.qz__my_role(), public.qz__own_contest(bigint), public.qz__before_start(public.qz_contests),
  public.qz__check_times(timestamptz, timestamptz),
  public.qz_choose_role(text, text), public.qz_create_contest(text, timestamptz, timestamptz),
  public.qz_update_contest(bigint, text, timestamptz, timestamptz), public.qz_save_source(bigint, text),
  public.qz_get_source(bigint),
  public.qz_save_question(bigint, bigint, text, text[], smallint, text, text, text, text),
  public.qz_delete_question(bigint), public.qz_set_approval(bigint, boolean),
  public.qz_setter_questions(bigint), public.qz_start_attempt(bigint), public.qz_attempt_view(bigint),
  public.qz_record_leave(bigint), public.qz_submit(bigint, jsonb), public.qz_my_answers(bigint),
  public.qz_leaderboard(bigint), public.qz_contest_attempts(bigint)
from public, anon, authenticated;

grant execute on function
  public.qz_choose_role(text, text), public.qz_create_contest(text, timestamptz, timestamptz),
  public.qz_update_contest(bigint, text, timestamptz, timestamptz), public.qz_save_source(bigint, text),
  public.qz_get_source(bigint),
  public.qz_save_question(bigint, bigint, text, text[], smallint, text, text, text, text),
  public.qz_delete_question(bigint), public.qz_set_approval(bigint, boolean),
  public.qz_setter_questions(bigint), public.qz_start_attempt(bigint), public.qz_attempt_view(bigint),
  public.qz_record_leave(bigint), public.qz_submit(bigint, jsonb), public.qz_my_answers(bigint),
  public.qz_contest_attempts(bigint)
to authenticated;

grant execute on function public.qz_leaderboard(bigint) to anon, authenticated;
