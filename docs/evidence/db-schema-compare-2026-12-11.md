# 배포 DB와 db/schema.sql 대조 (2026-12-11 16:49 KST, 공고 2.7.2)

- 목적: 공고 2.7.2항은 db/schema.sql이 실제 DB의 테이블, 제약, 정책을 담아야 한다고 함. schema.sql은 손으로 쓰고 패치를 반영한 파일이라 실제 DB와 같은지 확인함
- 방법: 같은 읽기 전용 조회 쿼리(db/export-check.sql: 열, 제약, RLS, 정책, 표·열 권한, 함수 실행 권한, 함수 본문 md5)를
  1. Supabase 대시보드 SQL Editor(프로젝트 quiz-contest)에서 실행 → 138행
  2. 로컬 PGlite에서 db/schema.sql만 실행한 DB에 실행(tests/db/export-local.mjs) → 171행. 이 중 33행은 PGlite(Postgres 18)만 NOT NULL을 pg_constraint에 따로 내보낸 것이라 뺌 → 138행
- 두 결과를 바이트 순서로 정렬하고 줄바꿈으로 이어 SHA-256을 계산함

## 출력(원문)
```
배포 DB (Supabase SQL Editor 결과를 브라우저에서 계산, 16:49:10)
{"n":138,"sha256":"4570d380798d70dc9259aa2097f903820470b5e953121847e8bfa38a8753e492","at":"16:49:10"}

로컬 (db/schema.sql, 커밋 2f1d8fa)
$ grep -v '^constraint .*NOT NULL' local.txt | LC_ALL=C sort > local_f.txt; wc -l < local_f.txt
138
sha256 4570d380798d70dc9259aa2097f903820470b5e953121847e8bfa38a8753e492
```

## 판정
- 해시가 같음 → 배포 DB의 qz_ 테이블 열, 제약, RLS, 정책, 표·열 권한, 함수 20개의 본문과 실행 권한이 db/schema.sql과 같음
- 이 쿼리에 들어가지 않은 것: 인덱스(qz_questions_contest_idx, qz_attempts_contest_idx)
- SQL Editor의 쿼리는 저장하지 않았고 DB는 바꾸지 않음(select만 실행)

## 비교한 줄(로컬, 배포 DB와 해시가 같음)
```
column | qz_attempts.choice_orders jsonb(jsonb) null=NO default=-
column | qz_attempts.contest_id bigint(int8) null=NO default=-
column | qz_attempts.id bigint(int8) null=NO default=-
column | qz_attempts.is_late boolean(bool) null=NO default=false
column | qz_attempts.leave_count integer(int4) null=NO default=0
column | qz_attempts.player_id uuid(uuid) null=NO default=-
column | qz_attempts.question_order ARRAY(_int8) null=NO default=-
column | qz_attempts.score integer(int4) null=YES default=-
column | qz_attempts.started_at timestamp with time zone(timestamptz) null=NO default=now()
column | qz_attempts.submitted_at timestamp with time zone(timestamptz) null=YES default=-
column | qz_contests.created_at timestamp with time zone(timestamptz) null=NO default=now()
column | qz_contests.ends_at timestamp with time zone(timestamptz) null=NO default=-
column | qz_contests.id bigint(int8) null=NO default=-
column | qz_contests.setter_id uuid(uuid) null=NO default=-
column | qz_contests.source_text text(text) null=NO default=''::text
column | qz_contests.starts_at timestamp with time zone(timestamptz) null=NO default=-
column | qz_contests.title text(text) null=NO default=-
column | qz_profiles.created_at timestamp with time zone(timestamptz) null=NO default=now()
column | qz_profiles.display_name text(text) null=NO default=-
column | qz_profiles.role text(text) null=NO default=-
column | qz_profiles.user_id uuid(uuid) null=NO default=-
column | qz_questions.approved boolean(bool) null=NO default=false
column | qz_questions.body text(text) null=NO default=-
column | qz_questions.choices ARRAY(_text) null=NO default=-
column | qz_questions.contest_id bigint(int8) null=NO default=-
column | qz_questions.correct_choice smallint(int2) null=NO default=-
column | qz_questions.created_at timestamp with time zone(timestamptz) null=NO default=now()
column | qz_questions.criterion text(text) null=NO default=''::text
column | qz_questions.evidence text(text) null=NO default=''::text
column | qz_questions.evidence_source text(text) null=NO default=''::text
column | qz_questions.id bigint(int8) null=NO default=-
column | qz_questions.origin text(text) null=NO default='manual'::text
column | qz_responses.attempt_id bigint(int8) null=NO default=-
column | qz_responses.choice smallint(int2) null=NO default=-
column | qz_responses.question_id bigint(int8) null=NO default=-
column_grant | qz_contests.created_at anon SELECT
column_grant | qz_contests.created_at authenticated SELECT
column_grant | qz_contests.ends_at anon SELECT
column_grant | qz_contests.ends_at authenticated SELECT
column_grant | qz_contests.id anon SELECT
column_grant | qz_contests.id authenticated SELECT
column_grant | qz_contests.setter_id anon SELECT
column_grant | qz_contests.setter_id authenticated SELECT
column_grant | qz_contests.starts_at anon SELECT
column_grant | qz_contests.starts_at authenticated SELECT
column_grant | qz_contests.title anon SELECT
column_grant | qz_contests.title authenticated SELECT
constraint | qz_attempts qz_attempts_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id) ON DELETE CASCADE
constraint | qz_attempts qz_attempts_leave_count_check CHECK ((leave_count >= 0))
constraint | qz_attempts qz_attempts_once UNIQUE (contest_id, player_id)
constraint | qz_attempts qz_attempts_pkey PRIMARY KEY (id)
constraint | qz_attempts qz_attempts_player_id_fkey FOREIGN KEY (player_id) REFERENCES qz_profiles(user_id)
constraint | qz_contests qz_contests_length CHECK ((((ends_at - starts_at) >= '00:06:00'::interval) AND ((ends_at - starts_at) <= '24:00:00'::interval)))
constraint | qz_contests qz_contests_pkey PRIMARY KEY (id)
constraint | qz_contests qz_contests_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES qz_profiles(user_id)
constraint | qz_contests qz_contests_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 100)))
constraint | qz_profiles qz_profiles_display_name_check CHECK (((char_length(btrim(display_name)) >= 1) AND (char_length(btrim(display_name)) <= 40)))
constraint | qz_profiles qz_profiles_pkey PRIMARY KEY (user_id)
constraint | qz_profiles qz_profiles_role_check CHECK ((role = ANY (ARRAY['setter'::text, 'player'::text])))
constraint | qz_profiles qz_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
constraint | qz_questions qz_questions_body_check CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 1000)))
constraint | qz_questions qz_questions_choices_check CHECK ((array_length(choices, 1) = 4))
constraint | qz_questions qz_questions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id) ON DELETE CASCADE
constraint | qz_questions qz_questions_correct_choice_check CHECK (((correct_choice >= 1) AND (correct_choice <= 4)))
constraint | qz_questions qz_questions_origin_check CHECK ((origin = ANY (ARRAY['manual'::text, 'ai'::text])))
constraint | qz_questions qz_questions_pkey PRIMARY KEY (id)
constraint | qz_responses qz_responses_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES qz_attempts(id) ON DELETE CASCADE
constraint | qz_responses qz_responses_choice_check CHECK (((choice >= 1) AND (choice <= 4)))
constraint | qz_responses qz_responses_pkey PRIMARY KEY (attempt_id, question_id)
constraint | qz_responses qz_responses_question_id_fkey FOREIGN KEY (question_id) REFERENCES qz_questions(id) ON DELETE CASCADE
func_acl | qz__before_start(c qz_contests) anon=false
func_acl | qz__before_start(c qz_contests) authenticated=false
func_acl | qz__check_times(p_starts timestamp with time zone, p_ends timestamp with time zone) anon=false
func_acl | qz__check_times(p_starts timestamp with time zone, p_ends timestamp with time zone) authenticated=false
func_acl | qz__my_role() anon=false
func_acl | qz__my_role() authenticated=false
func_acl | qz__own_contest(p_contest_id bigint) anon=false
func_acl | qz__own_contest(p_contest_id bigint) authenticated=false
func_acl | qz_attempt_view(p_contest_id bigint) anon=false
func_acl | qz_attempt_view(p_contest_id bigint) authenticated=true
func_acl | qz_choose_role(p_role text, p_display_name text) anon=false
func_acl | qz_choose_role(p_role text, p_display_name text) authenticated=true
func_acl | qz_contest_attempts(p_contest_id bigint) anon=false
func_acl | qz_contest_attempts(p_contest_id bigint) authenticated=true
func_acl | qz_create_contest(p_title text, p_starts timestamp with time zone, p_ends timestamp with time zone) anon=false
func_acl | qz_create_contest(p_title text, p_starts timestamp with time zone, p_ends timestamp with time zone) authenticated=true
func_acl | qz_delete_question(p_question_id bigint) anon=false
func_acl | qz_delete_question(p_question_id bigint) authenticated=true
func_acl | qz_get_source(p_contest_id bigint) anon=false
func_acl | qz_get_source(p_contest_id bigint) authenticated=true
func_acl | qz_leaderboard(p_contest_id bigint) anon=true
func_acl | qz_leaderboard(p_contest_id bigint) authenticated=true
func_acl | qz_my_answers(p_contest_id bigint) anon=false
func_acl | qz_my_answers(p_contest_id bigint) authenticated=true
func_acl | qz_record_leave(p_attempt_id bigint) anon=false
func_acl | qz_record_leave(p_attempt_id bigint) authenticated=true
func_acl | qz_save_question(p_contest_id bigint, p_question_id bigint, p_body text, p_choices text[], p_correct smallint, p_criterion text, p_evidence text, p_evidence_source text, p_origin text) anon=false
func_acl | qz_save_question(p_contest_id bigint, p_question_id bigint, p_body text, p_choices text[], p_correct smallint, p_criterion text, p_evidence text, p_evidence_source text, p_origin text) authenticated=true
func_acl | qz_save_source(p_contest_id bigint, p_text text) anon=false
func_acl | qz_save_source(p_contest_id bigint, p_text text) authenticated=true
func_acl | qz_set_approval(p_question_id bigint, p_approve boolean) anon=false
func_acl | qz_set_approval(p_question_id bigint, p_approve boolean) authenticated=true
func_acl | qz_setter_questions(p_contest_id bigint) anon=false
func_acl | qz_setter_questions(p_contest_id bigint) authenticated=true
func_acl | qz_start_attempt(p_contest_id bigint) anon=false
func_acl | qz_start_attempt(p_contest_id bigint) authenticated=true
func_acl | qz_submit(p_attempt_id bigint, p_answers jsonb) anon=false
func_acl | qz_submit(p_attempt_id bigint, p_answers jsonb) authenticated=true
func_acl | qz_update_contest(p_contest_id bigint, p_title text, p_starts timestamp with time zone, p_ends timestamp with time zone) anon=false
func_acl | qz_update_contest(p_contest_id bigint, p_title text, p_starts timestamp with time zone, p_ends timestamp with time zone) authenticated=true
func_md5 | qz__before_start(c qz_contests) secdef=false md5=5a7a2fc28e44f6db69245d40cb308782
func_md5 | qz__check_times(p_starts timestamp with time zone, p_ends timestamp with time zone) secdef=false md5=c4c2e8168faa616029d74e2c0dace2ea
func_md5 | qz__my_role() secdef=true md5=07480923443d9d5241cb2462f080b760
func_md5 | qz__own_contest(p_contest_id bigint) secdef=true md5=7da764cb1daa6d8d457f1a8329b84573
func_md5 | qz_attempt_view(p_contest_id bigint) secdef=true md5=46bba1f92cdaac166db2d82ebf65ebbc
func_md5 | qz_choose_role(p_role text, p_display_name text) secdef=true md5=fb7b24b01781cbe810ab6f0e0226d732
func_md5 | qz_contest_attempts(p_contest_id bigint) secdef=true md5=ed3067bd6112af72fe3dff4538196bd5
func_md5 | qz_create_contest(p_title text, p_starts timestamp with time zone, p_ends timestamp with time zone) secdef=true md5=b8a8e1836b19aab5ed5999affeff1dd3
func_md5 | qz_delete_question(p_question_id bigint) secdef=true md5=39217cc12682600f6848443815822cdf
func_md5 | qz_get_source(p_contest_id bigint) secdef=true md5=e06a7a8e658c7d37c9ef08570feae545
func_md5 | qz_leaderboard(p_contest_id bigint) secdef=true md5=58a6d716bdd6f3185aef2e734d6d4500
func_md5 | qz_my_answers(p_contest_id bigint) secdef=true md5=9a300e0db8828dfe46162242988fffa6
func_md5 | qz_record_leave(p_attempt_id bigint) secdef=true md5=03e76cbbcb29af9789891ae99f680349
func_md5 | qz_save_question(p_contest_id bigint, p_question_id bigint, p_body text, p_choices text[], p_correct smallint, p_criterion text, p_evidence text, p_evidence_source text, p_origin text) secdef=true md5=4eb4037355a56f030a4310aef46ef8b5
func_md5 | qz_save_source(p_contest_id bigint, p_text text) secdef=true md5=c2b6de2ed0467be6b016faea44f44228
func_md5 | qz_set_approval(p_question_id bigint, p_approve boolean) secdef=true md5=b681d8550ac0d4175714308850cc6f51
func_md5 | qz_setter_questions(p_contest_id bigint) secdef=true md5=165ad3d27fb6e4b447465c2b66b4a4d8
func_md5 | qz_start_attempt(p_contest_id bigint) secdef=true md5=0a9c301e0a69ff6ced12d8156c682533
func_md5 | qz_submit(p_attempt_id bigint, p_answers jsonb) secdef=true md5=3fa86aebf20aed2bd3eeb65558146714
func_md5 | qz_update_contest(p_contest_id bigint, p_title text, p_starts timestamp with time zone, p_ends timestamp with time zone) secdef=true md5=ce4cc7c973dbbd2742edeaf444b0f17d
policy | qz_contests qz_contests_select_all SELECT to anon,authenticated using true check -
policy | qz_profiles qz_profiles_select_own SELECT to authenticated using (user_id = auth.uid()) check -
rls | qz_attempts rls=true
rls | qz_contests rls=true
rls | qz_profiles rls=true
rls | qz_questions rls=true
rls | qz_responses rls=true
table_grant | qz_profiles authenticated SELECT
```

## 인덱스 (16:50, 배포 DB에서 pg_indexes 조회 원문)
```
qz_attempts_contest_idx CREATE INDEX qz_attempts_contest_idx ON public.qz_attempts USING btree (contest_id) ;; qz_attempts_once CREATE UNIQUE INDEX qz_attempts_once ON public.qz_attempts USING btree (contest_id, player_id) ;; qz_attempts_pkey CREATE UNIQUE INDEX qz_attempts_pkey ON public.qz_attempts USING btree (id) ;; qz_contests_pkey CREATE UNIQUE INDEX qz_contests_pkey ON public.qz_contests USING btree (id) ;; qz_profiles_pkey CREATE UNIQUE INDEX qz_profiles_pkey ON public.qz_profiles USING btree (user_id) ;; qz_questions_contest_idx CREATE INDEX qz_questions_contest_idx ON public.qz_questions USING btree (contest_id) ;; qz_questions_pkey CREATE UNIQUE INDEX qz_questions_pkey ON public.qz_questions USING btree (id) ;; qz_responses_pkey CREATE UNIQUE INDEX qz_responses_pkey ON public.qz_responses USING btree (attempt_id, question_id)
```
- schema.sql의 create index 2개(qz_questions_contest_idx, qz_attempts_contest_idx)와 기본 키·유일 제약의 인덱스 6개와 같음
