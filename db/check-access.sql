-- 접근 설정 확인 쿼리: 테이블별 RLS, anon/authenticated의 표 권한·열 권한, 정책 (docs/DESIGN.md 2.3절과 비교)
select '테이블' as 구분, c.relname as 이름,
       case when c.relrowsecurity then 'RLS 켜짐' else 'RLS 꺼짐' end as 내용
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'qz\_%'
union all
select '표 권한', table_name, grantee || ': ' || string_agg(privilege_type, ', ')
  from information_schema.role_table_grants
 where table_schema = 'public' and table_name like 'qz\_%' and grantee in ('anon', 'authenticated')
 group by table_name, grantee
union all
select '열 권한', table_name, grantee || ': ' || string_agg(column_name, ', ')
  from information_schema.column_privileges
 where table_schema = 'public' and table_name like 'qz\_%' and grantee in ('anon', 'authenticated')
 group by table_name, grantee
union all
select '정책', tablename, policyname || ' (' || cmd || ')'
  from pg_policies where schemaname = 'public' and tablename like 'qz\_%'
order by 1, 2, 3;

-- 함수 실행 권한: qz_ 함수마다 anon/authenticated가 실행할 수 있는지(리뷰 기타)
select p.proname as 함수,
       has_function_privilege('anon', p.oid, 'execute') as anon_실행,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_실행,
       p.prosecdef as security_definer
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname like 'qz\_%'
 order by 1;
