# code-reviewer 서브에이전트 검토 결과 (2026-12-11 01:56~02:00)

- 호출: 본 대화의 클로드가 `.claude/agents/code-reviewer.md` 에이전트(sonnet, 읽기 전용 도구)에게 맡김
- 요청 요지: 공고 1.2 "다른 사용자의 데이터를 읽거나 고치는 요청을 막는지 검토", 정답 공개 전 정답 경로, 시작 뒤 수정·재응시·재제출, 지각·점수 조작, security definer 함수, 키 노출
- 아래 "에이전트 원문 요약"은 에이전트가 돌려준 내용이고, "처리"는 그 뒤 클로드와 학생이 판단한 것임(docs/reviews/2026-12-11-decisions.md)

## 에이전트가 낸 지적

| # | 심각도 | 위치 | 지적 |
|---|---|---|---|
| F1 | 중간 | db/schema.sql qz_save_source, qz_set_approval | 승인한 뒤 자료(source_text)를 바꾸면, 근거 문장이 자료에 없는 문항이 승인 상태로 남음(공고 2.5-3) |
| F2 | 낮음(추측) | qz_attempt_view의 'no', AttemptForm의 value | 응시 화면의 라디오 값이 섞기 전 번호라 HTML에 원래 번호가 보임. 정답 위치 편향이 있으면 단서가 됨 |
| F3 | 낮음(추측) | lib/supabase/server.js, proxy.js | 로그인 쿠키가 httpOnly가 아닐 수 있음(XSS가 생기면 토큰이 읽힘) |
| F4 | 낮음 | lib/msg.js | DB 오류 원문(테이블·제약 이름)이 result와 URL로 나감 |
| F5 | 낮음 | components/Result.js, ?r= | URL의 r 값을 그대로 result에 보여 주므로 주소만으로 "제출" 같은 문구를 만들 수 있음 |
| 기타 | 낮음 | qz_submit | auth.uid()가 null일 때 소유자 검사가 null이 됨(현재는 authenticated만 실행 가능해 닿지 않음) |
| 기타 | 낮음 | AttemptForm 제출 단추 | 두 번 누르면 두 번째 "막힘: 이미 냈음"이 첫 결과를 덮을 수 있음(추측) |
| 기타 | 낮음 | db/check-access.sql | 함수 실행 권한도 확인하면 좋음 |
| 기타 | 낮음 | .gitignore | .env.production 같은 이름은 막지 않음 |

## 에이전트가 "문제 아님"으로 본 것

- 다른 사용자의 답안·점수·역할·응시 기록 읽기·쓰기 경로: 못 찾음(표 권한·RLS·함수 소유자 검사)
- 정답 공개 전 정답 경로: 못 찾음(qz_setter_questions는 출제자만, qz_my_answers는 revealed일 때만)
- 시작 뒤 수정, 두 번 응시, 두 번 제출: qz__before_start, unique 제약, for update로 막음
- 지각·점수: DB의 now()와 DB 계산
- 키 노출: secret 키 사용 없음, OPENROUTER_API_KEY는 server-only 파일에서만

## 에이전트가 밝힌 한계

- 코드를 실행하지 않고 읽기만 함. 재현 방법은 실행하지 않은 예시
