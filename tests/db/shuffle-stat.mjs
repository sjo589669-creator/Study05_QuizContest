import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
 grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
await db.exec(readFileSync('../../db/schema.sql','utf8'));
const S='00000000-0000-0000-0000-000000000001';
await db.query('insert into auth.users values ($1)',[S]);
await db.exec(`insert into qz_profiles values ('${S}','s','setter',now());
 insert into qz_contests(setter_id,title,starts_at,ends_at) values ('${S}','t',now()-interval '1 min',now()+interval '1 hour');
 insert into qz_questions(contest_id,body,choices,correct_choice,approved) select 1,'q'||g,array['a','b','c','d'],1,true from generate_series(1,5) g;`);
const N=200, cnt={};
for (let i=0;i<N;i++){
  const u=`00000000-0000-0000-0000-${String(1000+i).padStart(12,'0')}`;
  await db.query('insert into auth.users values ($1)',[u]); await db.query(`insert into qz_profiles values ($1,'p','player',now())`,[u]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u]); await db.exec('set role authenticated');
  await db.query('select qz_start_attempt(1)'); await db.exec('reset role');
}
const r=await db.query('select array_to_string(question_order,\',\') o, count(*)::int c from qz_attempts group by 1 order by 2 desc');
console.log(`응시 ${N}회, 서로 다른 문항 순서 ${r.rows.length}가지(가능한 순서 120), 가장 많이 나온 순서 ${r.rows[0].o} ${r.rows[0].c}회`);
const same = (await db.query(`select count(*)::int c from qz_attempts a join qz_attempts b on a.id<b.id and a.question_order=b.question_order`)).rows[0].c;
console.log(`같은 순서인 응시 쌍 ${same} / 전체 쌍 ${N*(N-1)/2} = ${(same/(N*(N-1)/2)).toFixed(4)} (기대값 1/120 = 0.0083)`);
