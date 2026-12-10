# MCP 대화 화면 3가지 (공고 3.3-4)

보고서에 넣을 대화 화면 3가지를 만드는 순서. **Claude 앱 Code 탭**(또는 터미널의 Claude Code)에서 이 저장소를 연 채로 진행하고, 대화 화면을 캡처한다.
캡처할 때는 클로드가 MCP 도구를 부른 줄과 그 결과가 함께 보여야 한다(공고 3.3-5의 "MCP를 부르고 그 결과가 보이는 대화 화면").

주의
- 마감(12/14 23:59) **전에** 끝낸다. 마감 뒤에는 MCP로도 Supabase를 바꾸면 안 된다(공고 3.2-1 ②).
- 채점용 계정 비밀번호, secret 키, 오픈라우터 키를 프롬프트나 대화에 쓰지 않는다(공고 3.2-3).
- 실제 사람의 이름이나 학번을 쓰지 않는다(공고 3.2-4).

## 0. MCP 연결 (한 번만)

```bash
# Playwright MCP
claude mcp add playwright -- npx @playwright/mcp@latest
# Supabase MCP (이 프로젝트만)
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=ofombleexwkxdhcnjlpr"
```
Supabase MCP는 처음 쓸 때 브라우저에서 Supabase 로그인과 허락을 묻는다. 허락은 사용자가 직접 한다.
`/mcp`로 두 서버가 connected인지 본다.

## 1. Playwright MCP로 배포 앱 시험

```
Playwright MCP로 https://study05-quiz-contest.vercel.app 를 열어 다음을 시험하고, 단계마다 무엇을 눌렀고 화면에 무엇이 보였는지 표로 보고해 줘. 로그인은 하지 마.
1. 첫 화면에 data-testid가 contest-card인 카드가 몇 개인지, 각 카드의 contest-title과 contest-status
2. 첫 번째 대회를 눌러 대회 화면에 contest-title, contest-starts-at, contest-ends-at이 있는지
3. 그 대회의 순위표 화면(/contests/<id>/leaderboard)에서 leaderboard-row의 개수와 첫 행의 내용
4. 로그인하지 않은 상태로 /contests/new 에 들어가면 무엇이 보이는지
5. 로그인 칸에 없는 계정 no-such-user@example.invalid 와 아무 비밀번호를 넣고 login-submit을 눌렀을 때 result에 나온 글
각 단계의 화면을 browser_snapshot으로 확인한 근거와 함께 써 줘.
```

## 2. Supabase MCP로 테이블과 접근 설정 확인

```
Supabase MCP로 이 프로젝트의 qz_로 시작하는 테이블을 확인해 줘. 아무것도 바꾸지 말고 읽기만 해.
1. list_tables로 qz_ 테이블 목록
2. execute_sql로 db/check-access.sql 의 쿼리를 실행해서
   - 테이블마다 RLS가 켜져 있는지
   - anon, authenticated 역할의 테이블 권한과 열 권한
   - RLS 정책 목록
   - qz_ 함수의 실행 권한
3. 결과를 표로 정리하고, docs/DESIGN.md 의 권한 표와 다른 곳이 있는지 비교해 줘.
4. 지금 DB에 있는 qz_ 테이블, 제약, 정책을 SQL로 내보내 db/schema-export.sql 로 저장하고, db/schema.sql 과 다른 곳을 알려 줘.
```
4는 공고 2.7.2("db/schema.sql은 Supabase MCP나 클로드에게 SQL로 내보내게 해 만듦")에 맞추는 단계다. 다른 곳이 나오면 db/schema.sql을 DB에 맞게 고치고 커밋한다.

## 3. 클로드에게 시켜 Supabase MCP로 접근 설정 바꾸기

바꿀 내용: **앞으로 public 스키마에 새로 만드는 테이블·함수에 anon과 authenticated 권한이 자동으로 붙지 않게 하기**.
Supabase는 새 테이블에 anon과 authenticated의 모든 권한을, 새 함수에는 모든 역할의 실행 권한을 자동으로 준다. 지금 qz_ 테이블과 함수는 schema.sql에서 하나하나 회수했지만, 나중에 테이블을 더하면 회수를 빠뜨릴 수 있다. 지금 있는 테이블과 함수의 권한은 바뀌지 않으므로 앱 동작은 그대로다.

```
Supabase MCP로 이 프로젝트의 접근 설정을 다음처럼 바꿔 줘.
1. 바꾸기 전에 execute_sql로 pg_default_acl 에서 public 스키마의 기본 권한을 조회해 보여 줘.
2. apply_migration으로 이름 qz_default_privileges 마이그레이션을 적용해 줘:
   alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
   alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;
3. 바꾼 뒤 1과 같은 쿼리를 다시 실행해 차이를 보여 줘.
4. 지금 있는 qz_ 테이블과 함수의 권한이 그대로인지 db/check-access.sql 의 권한 쿼리로 확인해 줘.
5. 같은 두 줄을 db/schema.sql 끝의 권한 부분에 더해 줘(DB와 파일을 맞춤).
```
끝나면 배포 앱에서 첫 화면, 대회 화면, 순위표가 그대로 열리는지 본다.
db/schema.sql 변경은 커밋하고 푸시한다.
