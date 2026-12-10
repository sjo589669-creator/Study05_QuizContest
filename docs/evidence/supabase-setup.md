# Supabase 프로젝트 준비 기록 (2026-12-10)

- 프로젝트: quiz-contest, 지역 ap-northeast-2, 조직 quiz-contest
- 21:12 SQL Editor에서 db/schema.sql(커밋 753168b 판) 실행 → "Success. No rows returned" (화면 캡처: 사용자 보관)
- 21:14 SQL Editor에서 db/check-access.sql 실행 → 11행 (화면 캡처 2장: 사용자 보관)
  - 테이블 qz_attempts, qz_contests, qz_profiles, qz_questions, qz_responses: 모두 RLS 켜짐
  - 표 권한: qz_profiles authenticated: SELECT (그 밖의 표 권한 없음)
  - 열 권한: qz_contests anon/authenticated: id, setter_id, title, starts_at, ends_at, created_at (source_text 없음), qz_profiles authenticated: 4열
  - 정책: qz_contests_select_all (SELECT), qz_profiles_select_own (SELECT)
- 판정: docs/DESIGN.md 2.3절의 표와 같음
