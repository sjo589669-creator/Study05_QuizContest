# CLAUDE.md — Study05_QuizContest

공정한 온라인 퀴즈 대회 웹 앱(기말 과제). 근거 문서는 `docs/final-assignment-261204.pdf`이며, 규칙이 헷갈리면 반드시 이 공고를 다시 읽는다.

## 문서 위치
- PRD `docs/PRD.md`, 설계 `docs/DESIGN.md`, 구현 계획 `docs/PLAN.md`, 시험 계획 `docs/TEST-PLAN.md`
- DB 정의 `db/schema.sql`(테이블, 제약, 정책, 함수. 바꾸면 이 파일도 함께 고침)
- 클로드 오류 기록 `docs/CLAUDE-ERRORS.md`(실제로 일어난 일만 적음. 꾸며 쓰지 않음)

## 기술
- Next.js(App Router, TypeScript), Supabase(Postgres, Auth), Vercel 배포, OpenRouter(AI 초안)
- 접근 제한: 강의 7장 방식(서버 코드가 로그인 사용자를 확인)과 8장 방식(RLS, DB 함수)을 함께 씀

## 반드시 지킬 규칙
1. 테이블 이름은 `qz_`로 시작. 공고 2.7.3항의 테이블·열 이름을 그대로 씀
2. 금지한 동작은 화면에서 숨기는 것만으로 끝내지 않는다. 서버와 DB(RLS, 트리거, security definer 함수)가 막는다
3. 시각 판단은 DB의 `now()`로 한다. 브라우저 시각을 믿지 않는다
4. 비밀 키(SUPABASE secret/service_role), OPENROUTER_API_KEY, DB 비밀번호, 채점용 계정 비밀번호를 코드·커밋·문서에 쓰지 않는다. `NEXT_PUBLIC_`에는 Supabase 주소와 publishable 키만 둔다
5. 공고 2.6절의 `data-testid`를 정확히 붙인다. 목록에 없는 이름을 만들지 않는다
6. 실제 사람의 이름·학번을 문항·계정·캡처에 쓰지 않는다(제출자 본인 "1981 조서형"만 예외)
7. "확인했다", "막았다"고 보고하려면 실제로 실행한 명령과 출력을 함께 보인다. 실행하지 않았으면 "확인하지 않음"이라고 쓴다

## 커밋
- 단계별 문서는 그 단계를 마칠 때마다 커밋한다
- 클로드의 결과에서 틀린 곳을 찾으면, 고치기 전 상태를 먼저 커밋하고 그 뒤에 고친 커밋을 따로 만든다
