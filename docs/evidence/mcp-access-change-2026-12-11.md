# Supabase MCP로 접근 설정 바꾸기 (공고 3.3-4 세 번째 대화 화면, 2026-12-11)

- 도구: 이 대화(Claude 앱)에 연결한 Supabase 커넥터(MCP). 프로젝트 quiz-contest(ofombleexwkxdhcnjlpr)
- 바꾼 것: 앱이 읽지 않는 qz_contests.created_at 열의 SELECT 권한을 anon, authenticated에서 회수(최소 권한)
- 처음 제안한 "시퀀스 권한 회수"는 조회해 보니 이미 권한이 없어(usage/select/update 모두 false) 바꿀 것이 없었음. 그래서 대상을 바꿈

## 1. 바꾸기 전 (execute_sql, 18:19:28)
```
[{"grantee":"anon","select_columns":"created_at, ends_at, id, setter_id, starts_at, title"},
 {"grantee":"authenticated","select_columns":"created_at, ends_at, id, setter_id, starts_at, title"}]
```
## 2. 바꾸기 (apply_migration revoke_qz_contests_created_at_select)
```sql
revoke select (created_at) on public.qz_contests from anon, authenticated;
```
결과: {"success":true}
## 3. 바꾼 뒤 (execute_sql, 18:23:24)
```
column_grant anon           ends_at, id, setter_id, starts_at, title
column_grant authenticated  ends_at, id, setter_id, starts_at, title
policy       anon,authenticated  qz_contests_select_all SELECT using true
```
## 4. db/schema.sql 반영과 대조
- 커밋 d10d81c: grant select 열 목록에서 created_at을 뺌
- 배포 DB(execute_sql로 db/export-check.sql과 같은 쿼리, 18:23:59): `{"n":136,"sha256":"d0252590a782d549314acca1f9ddad85fd63e11b76248a704f1eb1f4cf0b09ed"}`
- 로컬 db/schema.sql(tests/db/export-local.mjs): 136행, sha256 d0252590a782d549314acca1f9ddad85fd63e11b76248a704f1eb1f4cf0b09ed → 같음
## 5. 앱 동작 확인 (배포판 d10d81c, 18:24)
- 응시자1과 외부인 모두: 첫 화면 대회 링크 9개, 목록 오류 없음, 대회 8 화면, 순위표 "1 응시자1 4 53"
- 공개 키로 REST 직접 요청(외부인):
```
select=created_at                  → 401 code=42501 permission denied for table qz_contests
select=id,title,starts_at,ends_at  → 200 rows=1 cols=id|title|starts_at|ends_at
```
