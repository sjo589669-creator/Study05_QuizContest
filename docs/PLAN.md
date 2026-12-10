# 구현 계획

- 근거: `docs/PRD.md`, `docs/DESIGN.md`. 단계를 마칠 때마다 커밋하고 푸시함(공고 1.2, 3.3-2)
- 역할별 서브에이전트(7장 7.3.1): product-manager, backend-developer, frontend-developer, ai-integration-specialist, qa-engineer, code-reviewer

| 단계 | 할 일 | 맡는 에이전트 | 끝난 것을 확인하는 방법 |
|---|---|---|---|
| 0 | 공고 커밋, PRD, 설계, 구현 계획, 시험 계획, 에이전트·스킬 | product-manager | 저장소에 docs/와 .claude/가 있음 |
| 1 | DB 정의 `db/schema.sql`: 테이블 5개, 제약, 표 권한, RLS, 함수 | backend-developer | Supabase SQL 편집기에서 실행해 오류 없음, 테이블 목록 확인 |
| 2 | Next.js 뼈대: Supabase 클라이언트(서버·브라우저), 미들웨어, 로그인(이메일·깃허브), 역할 선택, 화면 아래 build-sha·submitter | backend-developer | `npm run build` 통과 |
| 3 | 대회 개최, 대회 목록, 대회 화면(자료·문항·초안·승인) | frontend-developer, backend-developer | `npm run build` 통과 |
| 4 | AI 초안(OpenRouter, 실패 처리) | ai-integration-specialist | 키 없이 누르면 "실패" |
| 5 | 응시(시작·이어 풀기·섞기·이탈 기록·제출), 내 답안, 순위표, 응시 목록 | frontend-developer, backend-developer | `npm run build` 통과 |
| 6 | Supabase 프로젝트 만들기, schema 실행, 깃허브 OAuth 설정, Vercel 배포, 채점용 계정 5개 | 사람이 브라우저에서 함, 클로드가 안내 | 배포 주소에서 로그인 |
| 7 | 시험: 시험 계획의 항목을 배포 앱에서 실행, 표지 점검 코드, 콘솔 거절 확인 | qa-engineer, Playwright | 시험 결과 기록 |
| 8 | 리뷰: 다른 사용자의 데이터를 읽거나 고치는 요청을 막는지 검토(공고 1.2) | code-reviewer, quiz-review 스킬 | 지적과 처리 결과 기록 |
| 9 | README.md, 태그 final, 보고서 | | 공고 4.1, 4.2 |

## 순서를 이렇게 정한 이유

- DB를 먼저 만듦: 금지 규칙을 DB 함수가 지키므로, 화면은 그 함수를 부르기만 하면 됨(DESIGN 2.3)
- 6단계(외부 서비스 설정)는 클로드가 직접 할 수 없음: 이 작업 환경은 Supabase, Vercel에 접속할 수 없으므로 사람이 Claude 앱 브라우저에서 진행함
