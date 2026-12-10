// 재현: qz_start_attempt가 만든 choice_orders가 문항마다 다른가?
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;`);
await db.exec(readFileSync(process.argv[2], 'utf8'));
const S='00000000-0000-0000-0000-000000000001', P='00000000-0000-0000-0000-000000000011';
await db.query('insert into auth.users values ($1),($2)', [S, P]);
await db.exec(`insert into qz_profiles values ('${S}','s','setter',now()),('${P}','p','player',now())`);
const c = (await db.query(`insert into qz_contests(setter_id,title,starts_at,ends_at) values ('${S}','t',now()-interval '1 min',now()+interval '1 hour') returning id`)).rows[0].id;
for (let i=1;i<=10;i++) await db.query(`insert into qz_questions(contest_id,body,choices,correct_choice,approved) values ($1,$2,'{a,b,c,d}',1,false)`, [c, 'q'+i]);
await db.query('update qz_questions set approved = true where id in (select id from qz_questions order by id limit 10)');
let distinctPerAttempt = [];
for (let t=0;t<5;t++){
  await db.exec('delete from qz_attempts');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [P]); await db.exec('set role authenticated');
  await db.query('select qz_start_attempt($1)', [c]); await db.exec('reset role');
  const r = (await db.query('select choice_orders from qz_attempts')).rows[0].choice_orders;
  const uniq = new Set(Object.values(r).map(JSON.stringify));
  distinctPerAttempt.push(uniq.size);
  if (t===0) console.log('응시 1회의 choice_orders(문항 10개):', JSON.stringify(r));
}
console.log('응시 5회 각각에서 서로 다른 선택지 순서의 개수(10문항 중):', distinctPerAttempt.join(', '));
