# 콘솔 직접 요청 시험 (2026-12-11 01:40, 공고 2.4·3.1.1 "보안 수칙")

- 방법: 배포 앱 페이지(https://study05-quiz-contest.vercel.app)에서 브라우저 자바스크립트로 Supabase REST(`/rest/v1/...`)에 직접 요청함. 앱 화면과 서버 코드를 거치지 않음
- 공개 키(sb_publishable_)는 사용자가 채팅으로 줌. 이 문서와 저장소에는 키 값을 적지 않음
- "출제자2"는 로그인 쿠키의 토큰을 Authorization에 실음(토큰 값은 출력하지 않음). "외부인"은 공개 키만 보냄
- 아래는 실행 출력 원문(요청 이름 → HTTP 상태, 오류 코드, 메시지)

## 출제자2로 로그인한 요청

```
C1 qz_questions 읽기 → 403 code=42501 permission denied for table qz_questions
C1 qz_attempts 읽기 → 403 code=42501 permission denied for table qz_attempts
C1 qz_responses 읽기 → 403 code=42501 permission denied for table qz_responses
C1 qz_contests.source_text 읽기 → 403 code=42501 permission denied for table qz_contests
C1 qz_profiles 읽기(자기 행만) → 200 rows=1 cols=user_id|display_name|role|created_at
B22 qz_attempts 점수 UPDATE → 403 code=42501 permission denied for table qz_attempts
C1 qz_questions INSERT(승인된 문항) → 403 code=42501 permission denied for table qz_questions
C1 qz_contests DELETE → 403 code=42501 permission denied for table qz_contests
B1 qz_profiles role UPDATE → 403 code=42501 permission denied for table qz_profiles
C1 qz_responses INSERT → 403 code=42501 permission denied for table qz_responses
C3 남의 대회 자료 qz_get_source(1) → 403 code=42501 막힘: 자기 대회가 아님
C3 남의 대회 문항·정답 qz_setter_questions(1) → 403 code=42501 막힘: 자기 대회가 아님
B3 남의 대회 문항 저장(1) → 403 code=42501 막힘: 자기 대회가 아님
B9 시작 지난 자기 대회 문항 추가(2) → 403 code=42501 막힘: 시작 시각이 지난 대회는 고칠 수 없음
(자기 대회 2의 문항 id 하나: 10)
B9 시작 지난 자기 대회 승인 취소 → 403 code=42501 막힘: 시작 시각이 지난 대회는 고칠 수 없음
B9 시작 지난 자기 대회 문항 삭제 → 403 code=42501 막힘: 시작 시각이 지난 대회는 고칠 수 없음
B9 시작 지난 자기 대회 시각 변경 → 403 code=42501 막힘: 시작 시각이 지난 대회는 고칠 수 없음
B2 출제자 응시 시작(2) → 403 code=42501 막힘: 응시자만 응시할 수 있음
B1 역할 다시 고르기 → 403 code=42501 막힘: 역할은 한 번 정하면 바꿀 수 없음
C2 남의 응시 제출 qz_submit(1) → 403 code=42501 막힘: 자기 응시가 아님
C2 남의 응시 이탈 기록(1) → 403 code=42501 막힘: 기록할 수 있는 응시가 아님
내부 도우미 함수 qz__own_contest → 403 code=42501 permission denied for function qz__own_contest
```

## 외부인(로그인 없이 공개 키만)

```
외부인 qz_contests 목록(허용) → 200 rows=2 cols=id|title|starts_at|ends_at
외부인 qz_contests.source_text → 401 code=42501 permission denied for table qz_contests
외부인 qz_contests 전체 열(*) → 401 code=42501 permission denied for table qz_contests
외부인 qz_questions(정답 포함) → 401 code=42501 permission denied for table qz_questions
외부인 qz_attempts → 401 code=42501 permission denied for table qz_attempts
외부인 qz_responses → 401 code=42501 permission denied for table qz_responses
외부인 qz_profiles(이메일·역할) → 401 code=42501 permission denied for table qz_profiles
외부인 qz_attempts 점수 UPDATE → 401 code=42501 permission denied for table qz_attempts
외부인 qz_contests INSERT → 401 code=42501 permission denied for table qz_contests
외부인 순위표 qz_leaderboard(1)(허용) → 200 rows=1 cols=rank|display_name|score|elapsed
외부인 응시 시작 → 401 code=42501 permission denied for function qz_start_attempt
외부인 내 답안(정답) → 401 code=42501 permission denied for function qz_my_answers
외부인 출제자용 문항(정답) → 401 code=42501 permission denied for function qz_setter_questions
외부인 역할 고르기 → 401 code=42501 permission denied for function qz_choose_role
외부인 대회 개최 → 401 code=42501 permission denied for function qz_create_contest
```

## C4 브라우저로 내려온 코드의 키 검사

페이지 5개(/, /contests/1, /contests/2, /contests/2/attempts, /contests/1/leaderboard)와 그 페이지가 부르는 /_next/*.js 7개, 모두 612KB에서 검색:

```
{"hits":{"jwtLike":[],"openrouterKey":[],"openrouterName":[],"publishable":[],"secret":[],"serviceRole":[]},"pagesChecked":5,"scriptsChecked":7,"totalKB":612}
```

- secret 키, service_role, 오픈라우터 키·이름, JWT 형태 문자열 없음. 공개 키도 브라우저로 내려가지 않음(모든 DB 요청을 서버가 보냄)

## C5 저장소 전체(모든 커밋 이력) 검사

`git log -p --all`에서 sb_secret_, sk-or-, eyJhbGciOi, 공개 키 값 형태, 채점용 비밀번호 5개의 앞부분을 검색 → 모두 0건. .env 파일 커밋 이력 없음

## 판정

- 금지 요청 37개 모두 거절(표 권한 42501 또는 함수 안 검사 "막힘"), 허용 요청 3개(자기 프로필 1행, 대회 목록 4열, 순위표 4열)만 성공 → docs/DESIGN.md 2.3·2.4절과 같음

## 다시 배포한 뒤 (빌드 a8af287, 응시자2 로그인 상태)
숨은 iframe에 console.error/warn, uncaught, unhandledrejection을 가로채고 3.5초 기다려 모음.

| 경로 | 오류 | Application error | build-sha |
|---|---|---|---|
| / | 없음 | 아님 | a8af287 |
| /contests/1 | 없음 | 아님 | a8af287 |
| /contests/3 | 없음 | 아님 | a8af287 |
| /contests/3/my | 없음 | 아님 | a8af287 |
| /contests/3/attempt | 없음 | 아님 | a8af287 |
| /contests/1/leaderboard | 없음 | 아님 | a8af287 |
| /contests/new | 없음 | 아님 | a8af287 |
| /role | 없음 | 아님 | a8af287 |

진행 중 응시 화면(타이머가 도는 화면)은 아직 시험하지 않음 → 새 대회가 필요함.

## 단추 처리 중 잠금 확인 (배포 a8af287, 로그아웃 상태, 2026-12-11 02:2x KST)
없는 계정(no-such-user@example.invalid)과 틀린 비밀번호로 로그인 단추를 누르고 100ms마다 단추 상태를 읽음.

| 시각(ms) | disabled | 글 |
|---|---|---|
| 104 | true | 로그인 중… |
| 1605 | (페이지 이동) | |

결과 글: "실패: 로그인하지 못함. 이메일과 비밀번호를 확인하세요"
→ 요청이 끝날 때까지 약 1.5초 동안 단추가 잠기고, 실패 경로도 정상.
한계: 같은 순간(같은 JS 작업 안)에 연달아 부른 click()은 React가 다시 그리기 전이라 막는다고 단정할 수 없음. 사람의 두 번 누르기(보통 100ms 넘는 간격)는 이 시점에 이미 잠겨 있음.
