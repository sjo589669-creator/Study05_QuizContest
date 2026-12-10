# 설계: 공정한 온라인 퀴즈 대회 웹 앱

- 근거: `docs/PRD.md`(F·N 번호), 기말 과제 공고, 강의 7장·8장 노트
- 이 문서의 결정은 PRD의 요구를 어떻게 구현할지를 정한 것임

## 1. 구조

```
브라우저 ──(쿠키의 로그인 정보)──> Next.js 서버(Vercel) ──(공개 키 + 사용자 토큰)──> Supabase(DB, Auth)
                                    │
                                    └──(OPENROUTER_API_KEY, 서버 환경 변수)──> OpenRouter
```

- 접근 제한을 두 겹으로 함(공고 2.7.1, PRD N3)
  - 7장 방식: Next.js 서버 코드가 로그인한 사용자와 역할을 확인하고 그 사용자의 데이터만 요청해 브라우저로 보냄
  - 8장 방식: DB가 RLS와 함수 안의 검사로 다시 막음. 브라우저가 공개 키로 DB에 직접 요청해도 규칙이 지켜짐
- 앱은 Supabase secret 키를 쓰지 않음. 서버도 공개 키와 사용자의 로그인 토큰으로 요청하므로 RLS가 항상 걸림(8장 8.5.1 "비밀 키는 RLS를 거치지 않음")
- 환경 변수

| 이름 | 위치 | 내용 |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Vercel, 브라우저에 공개 | Supabase 프로젝트 주소 |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Vercel, 브라우저에 공개 | 공개 키(sb_publishable_) |
| OPENROUTER_API_KEY | Vercel 서버 전용 | AI 초안 |
| OPENROUTER_MODEL | Vercel 서버 전용(선택) | 모델 이름 |
| NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA | Vercel이 자동으로 넣음 | build-sha |

## 2. DB 설계 (공고 2.7.2~2.7.3)

### 2.1 테이블과 열

공고 2.7.3항의 필수 열은 굵게 표시함. 나머지는 이 앱이 더한 열임

**qz_profiles**: 사용자 1명당 1행
- **user_id** uuid PK, auth.users 참조
- **display_name** text
- **role** text, 'setter' 또는 'player'
- created_at

**qz_contests**: 대회
- **id** bigint PK
- **setter_id** uuid, qz_profiles 참조
- **title** text
- **starts_at**, **ends_at** timestamptz. 제약: 대회 길이 6분 이상 24시간 이하(F2)
- source_text text: 대회의 자료(F10)
- created_at

**qz_questions**: 문항(초안과 승인 문항)
- **id** bigint PK
- **contest_id** bigint, qz_contests 참조
- **body** text
- **choices** text[], 원소 4개(제약)
- **correct_choice** smallint 1~4. 섞기 전 출제자가 넣은 순서의 번호
- **approved** boolean, 기본 false(F6)
- criterion text: 판단 기준, evidence text: 근거 문장, evidence_source text: 근거의 출처(F10)
- origin text: 'manual' 또는 'ai'
- created_at

**qz_attempts**: 응시
- **id** bigint PK
- **contest_id**, **player_id**(qz_profiles 참조)
- **started_at**, **submitted_at** timestamptz
- **score** int
- is_late boolean: 지각 제출(F15)
- leave_count int: 응시 화면을 벗어난 횟수(F19)
- question_order bigint[]: 이 응시의 문항 순서(F18)
- choice_orders jsonb: 문항별 선택지 순서, 예 {"12": [3,1,4,2]}(F18)
- 제약: (contest_id, player_id) 유일. 한 대회에 1번만 응시(F13)

**qz_responses**: 응시의 문항별 답
- **attempt_id**, **question_id**, **choice** smallint 1~4. 섞기 전 순서의 번호
- PK (attempt_id, question_id)

### 2.2 ER 다이어그램

```
auth.users 1──1 qz_profiles 1──N qz_contests 1──N qz_questions
                     │                 │                │
                     │                 1                │
                     └──────1──N qz_attempts N──1───────┘(contest)
                                       │
                                       1──N qz_responses N──1 qz_questions
```

### 2.3 권한: 표 권한 + RLS + 함수 (8장 8.5.1, 8.6.1 "표 권한과 RLS의 두 단계")

- 다섯 테이블 모두 RLS를 켬
- anon, authenticated 역할의 표 권한은 아래만 줌. INSERT, UPDATE, DELETE 권한은 어느 테이블에도 주지 않음

| 테이블 | 직접 읽기 | 정책 |
|---|---|---|
| qz_profiles | authenticated: 모든 열 | 자기 행만(user_id = auth.uid()) |
| qz_contests | anon, authenticated: id, setter_id, title, starts_at, ends_at, created_at (source_text 제외) | 모든 행 |
| qz_questions | 없음 | 없음 |
| qz_attempts | 없음 | 없음 |
| qz_responses | 없음 | 없음 |

- 쓰기와 민감한 읽기는 모두 security definer 함수로만 함. 함수 안에서 auth.uid(), 역할, DB의 now()를 검사함(공고 2.2-5 "서버 시각")
- 그래서 브라우저가 공개 키로 표에 직접 INSERT, UPDATE, DELETE를 보내면 표 권한에서 거절됨(8장 8.0.2 "status 403, 42501")
- 문항과 정답은 표를 직접 읽을 수 없으므로, 정답 공개 시각 전에 남이 정답을 읽을 길이 없음(F22)
- 대회의 자료(source_text)도 출제자만 읽음. 응시자가 자료를 열람해 답을 찾지 못하게 함(공고 1.2)

### 2.4 함수 목록

| 함수 | 누가 | 검사 |
|---|---|---|
| qz_choose_role(role, display_name) | 로그인한 사람 | 이미 행이 있으면 거절(역할은 1번만, F26) |
| qz_create_contest(title, starts, ends) | 출제자 | 시작 > now(), 길이 6분~24시간(F2) |
| qz_update_contest(id, title, starts, ends) | 그 대회의 출제자 | now() < 기존 시작 시각(F11) + F2 |
| qz_save_source(contest_id, text) | 그 대회의 출제자 | now() < 시작 시각 |
| qz_get_source(contest_id) | 그 대회의 출제자 | |
| qz_save_question(contest_id, id, body, choices, correct, criterion, evidence, evidence_source, origin) | 그 대회의 출제자 | now() < 시작 시각. 저장하면 초안(approved=false)(F6) |
| qz_delete_question(id) | 그 대회의 출제자 | now() < 시작 시각 |
| qz_set_approval(id, approve) | 그 대회의 출제자 | now() < 시작 시각. 승인할 때 4가지 조건(F9) |
| qz_setter_questions(contest_id) | 그 대회의 출제자 | 정답 포함 전체 |
| qz_start_attempt(contest_id) | 응시자 | 시작~종료 사이, 승인 문항 5~20개, 응시 없음(F12, F13). 문항·선택지 순서를 섞어 저장(F18) |
| qz_attempt_view(contest_id) | 그 응시의 응시자 | 섞인 순서로 문항과 선택지(정답 제외). 제한 시간이 지나도 보임(F16) |
| qz_record_leave(attempt_id) | 그 응시의 응시자 | 제출 전에만 1 증가(F19) |
| qz_submit(attempt_id, answers) | 그 응시의 응시자 | 제출 전에만. submitted_at = now(). 300초 초과면 지각, 0점(F15). 점수는 DB가 계산 |
| qz_my_answers(contest_id) | 그 응시의 응시자 | 정답과 정오는 now() ≥ 종료 + 300초일 때만(F22, F23) |
| qz_leaderboard(contest_id) | 누구나(anon 포함) | 제출, 지각 아님만. rank() over(점수 내림, 풀이 시간 오름)(F21, F25) |
| qz_contest_attempts(contest_id) | 그 대회의 출제자 | 이름, 시작, 제출, 지각, leave_count(F19) |

- 실행 권한: 함수마다 PUBLIC에서 회수하고, 쓰기 함수는 authenticated에만, qz_leaderboard는 anon에도 줌
- 출제자는 응시 함수의 "응시자" 검사에서 거절되므로 자기 대회에 응시할 수 없음(공고 2.1)

### 2.5 승인 조건 (F9, 공고 2.5-3)

1. 본문이나 선택지에 "가장, 최초, 최고, 제일, 최대, 최소" 가운데 하나라도 있으면 criterion이 비어 있지 않아야 함
2. evidence가 비어 있지 않고, 대회의 source_text 안에 그대로(부분 문자열로) 있어야 함
3. evidence_source가 비어 있지 않아야 함
4. 선택지 4개가 앞뒤 공백을 지운 값으로 서로 달라야 함

## 3. 시각 처리 (F3, 공고 2.6.10)

- 시각 칸 값이 "2026-12-15T09:00"처럼 시차 표시가 없으면 서버가 "+09:00"을 붙여 한국 시각으로 읽음. 시차가 있으면 그대로 읽음
- 화면에는 Asia/Seoul로 표시함
- 지각, 진행 중, 정답 공개 같은 판단은 모두 DB 함수의 now()로 함

## 4. 화면과 data-testid (공고 2.6)

| 주소 | 화면 | 주요 data-testid |
|---|---|---|
| / | 첫 화면: 로그인, 대회 목록 | login-email, login-password, login-submit, login-github, logout, contest-link, contest-new |
| /role | 첫 로그인 뒤 역할 선택 | |
| /contests/new | 대회 개최 | contest-title, contest-starts, contest-ends, contest-save, result |
| /contests/[id] | 대회 화면 | source-text, source-save, ai-draft, question-body, question-choice-1~4, question-correct, question-criterion, question-evidence, question-evidence-source, question-save, question-approve, start-attempt, leaderboard-link, my-answers-link, result, "응시 목록" 링크 |
| /contests/[id]/attempt | 응시 화면 | attempt-question, answer-choice, submit-answers, result |
| /contests/[id]/attempts | 출제자의 응시 목록 | leave-count |
| /contests/[id]/my | 내 답안 | my-answers, my-score, my-answer-row, my-choice, correct-choice |
| /contests/[id]/leaderboard | 순위표 | leaderboard-row, rank, name, score, elapsed |
| 모든 화면 아래 | | build-sha, submitter |

- 초안 카드: 본문 글자와 question-approve를 한 카드 안에 둠. 카드 안에 다른 초안의 본문을 두지 않음. 승인한 문항에는 question-approve를 두지 않고 "승인 취소" 단추(표지 없음)를 둠(공고 2.6.5, 2.6.10)
- result 글의 첫 낱말: 제출, 지각, 막힘, 실패(공고 2.6.6)
- 금지한 동작의 단추는 숨김. 그래도 요청이 오면 서버와 DB가 거절하고 result에 "막힘"을 보임(공고 2.4)
- 내 답안의 my-answer-row에는 정답 공개 시각 전에 정답이나 정오에 관한 글을 두지 않음(공고 2.6.7)
- 순위표의 rank, score, elapsed에는 숫자만 씀(공고 2.6.8)

## 5. 응시 화면 동작

- 들어오면 서버가 qz_attempt_view로 문항을 받아 섞인 순서대로 1개 화면에 모두 보임
- 남은 시간을 보여 주되, 제출은 시간이 지나도 막지 않음(지각 판단은 DB가 함)
- 이탈 기록: 탭이 숨겨지거나(visibilitychange) 창이 포커스를 잃으면(blur) 1번 기록함. 돌아올 때까지 중복으로 세지 않음. 화면에 "응시 화면을 N번 벗어났습니다. 이 횟수는 출제자에게 보입니다."를 보임(F19)
- 제출하면 result에 "제출: 점수 N" 또는 "지각: 제한 시간이 지나 0점으로 기록됨"을 보임

## 6. AI 초안 (F7, F8, 7장 7.3.1)

- ai-draft를 누르면 서버가 source-text의 자료를 저장한 뒤 OpenRouter에 문항 1개를 JSON으로 요청함
- 프롬프트에 4가지 조건을 적고, 근거 문장은 자료에서 그대로 복사하라고 지시함
- 응답을 초안(origin='ai', approved=false)으로 저장함. 승인 조건은 DB가 다시 검사하므로 AI가 조건을 어겨도 승인되지 않음
- 키가 없거나, 응답이 없거나, JSON이 아니면 result에 "실패: …"를 보이고 손으로 넣는 칸을 안내함
