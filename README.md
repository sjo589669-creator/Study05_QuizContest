# Study05_QuizContest — 공정한 온라인 퀴즈 대회 웹 앱

- 앱 주소: https://study05-quiz-contest.vercel.app
- 제출자: 1981 조서형

## 쓰는 법 (공고 4.2-2)

- **출제자**: 로그인 → 첫 화면 "새 대회 개최"에서 이름과 시작·종료 시각(한국 시각)을 넣어 저장 → 대회 화면에서 자료를 저장하고 문항을 손으로 넣거나 "AI 초안"을 만든 뒤, 4가지 조건(판단 기준, 자료 속 근거 문장, 근거의 출처, 서로 다른 선택지)을 갖춘 초안을 승인함. 시작 시각이 지나면 고칠 수 없음
- **응시자**: 로그인 → 진행 중인 대회 화면에서 "응시 시작" → 5분 안에 한 화면의 문항을 모두 풀고 "답안 제출" → "내 답안"에서 점수를, 정답 공개 시각(종료 + 5분) 뒤에 정답을 확인함
- **외부인**: 로그인하지 않고 첫 화면의 대회 목록 → 대회 화면 → "순위표"를 봄
- 처음 로그인하면 역할(출제자/응시자)을 한 번 고르며, 그 뒤 바꿀 수 없음

## 접근 제한 방식 (공고 2.7.1)

**강의 7장 방식과 8장 방식을 함께 씀**
- 7장 방식: Next.js 서버 코드(`app/actions.js`, 각 페이지)가 로그인한 사용자와 역할을 확인하고, 그 사용자의 데이터만 DB에 요청해 브라우저로 보냄
- 8장 방식: Supabase 로그인과 RLS. 다섯 테이블 모두 RLS를 켜고, 표 권한은 필요한 SELECT만 줌. 쓰기와 민감한 읽기는 security definer 함수가 auth.uid(), 역할, DB 시각으로 검사함(`db/schema.sql`)
- 앱은 Supabase secret 키를 쓰지 않음. 브라우저에는 Supabase 주소와 공개 키만 있음

## DB 구조 (공고 2.7.3에서 더한 열)

공고 2.7.3항의 테이블과 열은 그대로 두고 아래 열만 더함. 정의는 `db/schema.sql`
- qz_contests.source_text: 대회의 자료
- qz_questions.criterion, evidence, evidence_source: 판단 기준, 근거 문장, 근거의 출처. origin: 'manual' 또는 'ai'
- qz_attempts.is_late: 지각 제출, leave_count: 응시 화면을 벗어난 횟수, question_order와 choice_orders: 이 응시의 문항·선택지 순서
- 모든 테이블에 created_at

## 문서 위치

기본 경로(공고 3.3-2)를 그대로 씀: `docs/PRD.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/TEST-PLAN.md`, 서브에이전트 `.claude/agents/`, 스킬 `.claude/skills/`

## 개발

- 환경 변수 이름은 `.env.example`. 값은 Vercel 환경 변수와 로컬 `.env.local`에만 둠
- DB 규칙 시험: `cd tests/db && npm install && npm test`(PGlite로 db/schema.sql을 실행)
