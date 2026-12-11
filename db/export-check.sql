-- 읽기 전용: qz_ 테이블·열·제약·정책·권한·함수 정의를 한 줄씩 내보냄
select kind || ' | ' || item as line from (
  select 'column' kind, table_name||'.'||column_name||' '||data_type||coalesce('('||udt_name||')','')||' null='||is_nullable||' default='||coalesce(column_default,'-') item
    from information_schema.columns where table_schema='public' and table_name like 'qz\_%'
  union all
  select 'constraint', conrelid::regclass||' '||conname||' '||pg_get_constraintdef(oid)
    from pg_constraint where connamespace='public'::regnamespace and conrelid::regclass::text like 'qz\_%'
  union all
  select 'rls', relname||' rls='||relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r' and relname like 'qz\_%'
  union all
  select 'policy', tablename||' '||policyname||' '||cmd||' to '||array_to_string(roles,',')||' using '||coalesce(qual,'-')||' check '||coalesce(with_check,'-')
    from pg_policies where schemaname='public' and tablename like 'qz\_%'
  union all
  select 'table_grant', table_name||' '||grantee||' '||privilege_type from information_schema.role_table_grants
    where table_schema='public' and table_name like 'qz\_%' and grantee in ('anon','authenticated')
  union all
  select 'column_grant', table_name||'.'||column_name||' '||grantee||' '||privilege_type from information_schema.column_privileges
    where table_schema='public' and table_name like 'qz\_%' and grantee in ('anon','authenticated')
      and (table_name, grantee, privilege_type) not in (select table_name, grantee, privilege_type from information_schema.role_table_grants where table_schema='public')
  union all
  select 'func_acl', p.proname||'('||pg_get_function_identity_arguments(p.oid)||') '||r.rolname||'='||has_function_privilege(r.rolname, p.oid, 'execute')
    from pg_proc p cross join (select rolname from pg_roles where rolname in ('anon','authenticated')) r
   where p.pronamespace='public'::regnamespace and p.proname like 'qz\_%'
  union all
  select 'func_md5', p.proname||'('||pg_get_function_identity_arguments(p.oid)||') secdef='||p.prosecdef||' md5='||md5(regexp_replace(p.prosrc,'\s+',' ','g'))
    from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'qz\_%'
) x order by 1;
