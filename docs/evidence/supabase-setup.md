# Supabase 프로젝트 준비 기록 (2026-12-10)

- 프로젝트: quiz-contest, 지역 ap-northeast-2, 조직 quiz-contest
- 21:12 SQL Editor에서 db/schema.sql(커밋 753168b 판) 실행 → "Success. No rows returned" (화면 캡처: 사용자 보관)
- 21:14 SQL Editor에서 db/check-access.sql 실행 → 11행 (화면 캡처 2장: 사용자 보관)
  - 테이블 qz_attempts, qz_contests, qz_profiles, qz_questions, qz_responses: 모두 RLS 켜짐
  - 표 권한: qz_profiles authenticated: SELECT (그 밖의 표 권한 없음)
  - 열 권한: qz_contests anon/authenticated: id, setter_id, title, starts_at, ends_at, created_at (source_text 없음), qz_profiles authenticated: 4열
  - 정책: qz_contests_select_all (SELECT), qz_profiles_select_own (SELECT)
- 판정: docs/DESIGN.md 2.3절의 표와 같음

# Vercel 배포 기록 (2026-12-10)

- 21:42 Vercel 프로젝트 study05-quiz-contest 첫 배포(Production, main 9c51a76). 환경 변수: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- 배포 주소 https://study05-quiz-contest.vercel.app 의 첫 화면을 Claude 앱 브라우저에서 읽은 결과(로그인 전):
  - build-sha "9c51a76", submitter "1981 조서형"
  - data-testid: login-email, login-password, login-submit, login-github, build-sha, submitter
  - 대회 목록: "아직 대회가 없습니다." (DB 읽기 오류 없음)

# 깃허브 로그인과 채점용 계정 (2026-12-10)

- 21:55 Claude 앱 브라우저에서 배포 앱의 login-github 클릭 → github.com/login/oauth/authorize 로 이동 확인
  (redirect_uri=https://ofombleexwkxdhcnjlpr.supabase.co/auth/v1/callback, redirect_to=https://study05-quiz-contest.vercel.app/auth/callback, scope=user:email)
- 22:00 사용자가 크롬에서 깃허브 승인 → 앱의 /role(역할 선택) 화면으로 돌아옴. 화면 아래 build-sha 7dcdf7c (화면 캡처: 사용자 보관)
- 22:45 Supabase Users에 채점용 계정 5개 생성(Auto Confirm). 비밀번호는 저장소에 없음 (Users 목록 캡처: 사용자 보관)
- 22:48 db/seed-grading-profiles.sql 실행 → 5행: 출제자1·2 setter, 응시자1·2·3 player, confirmed 모두 true (캡처: 사용자 보관)
- 22:53 qz_profiles 개수 확인 쿼리 → 5. 클로드는 6이라고 예상했으나(깃허브 계정도 역할을 저장했다고 가정함) 실제로는 깃허브 계정이 역할 선택 화면에서 저장 전이었음 (캡처: 사용자 보관)
- 22:58 사용자가 깃허브 계정으로 역할 선택(sjo589669, 출제자) → 첫 화면에 "sjo589669 출제자", 로그아웃, 새 대회 개최, build-sha 78a1414 (캡처: 사용자 보관)
