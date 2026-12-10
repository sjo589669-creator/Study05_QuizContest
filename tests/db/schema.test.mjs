// db/schema.sql을 PGlite(실제 Postgres)에서 실행하고 규칙 시험을 돌림.
// Supabase의 auth 스키마, auth.uid(), anon/authenticated 역할은 흉내 냄.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
const out = [];
const log = (s) => { out.push(s); console.log(s); };

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`);
await db.exec(readFileSync(process.argv[2], 'utf8'));
log('schema.sql 실행: 오류 없음');

const U = {
  setter1: '00000000-0000-0000-0000-000000000001',
  setter2: '00000000-0000-0000-0000-000000000002',
  player1: '00000000-0000-0000-0000-000000000011',
  player2: '00000000-0000-0000-0000-000000000012',
  player3: '00000000-0000-0000-0000-000000000013',
  newbie:  '00000000-0000-0000-0000-000000000099',
};
for (const id of Object.values(U)) await db.query('insert into auth.users values ($1)', [id]);

async function as(user, sql, params = []) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ? U[user] : '']);
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  try { const r = await db.query(sql, params); return { ok: true, rows: r.rows }; }
  catch (e) { return { ok: false, err: e.message.split('\n')[0] }; }
  finally { await db.exec('reset role'); }
}
async function admin(sql, params = []) { await db.exec('reset role'); return (await db.query(sql, params)).rows; }

let pass = 0, fail = 0;
function expect(name, cond, detail) {
  if (cond) { pass++; log(`PASS ${name}`); } else { fail++; log(`FAIL ${name} :: ${JSON.stringify(detail)}`); }
}

// 역할
for (const [u, r] of [['setter1','setter'],['setter2','setter'],['player1','player'],['player2','player'],['player3','player']]) {
  const res = await as(u, 'select qz_choose_role($1, $2)', [r, u]);
  expect(`역할 선택 ${u}`, res.ok, res);
}
let r = await as('player1', "select qz_choose_role('setter','x')");
expect('B1 역할 변경 거절', !r.ok && r.err.includes('막힘'), r);
r = await as('player1', "update qz_profiles set role='setter' where user_id=auth.uid()");
expect('B1 역할 직접 UPDATE 거절', !r.ok, r);
r = await as('player1', 'select * from qz_profiles');
expect('qz_profiles는 자기 행만', r.ok && r.rows.length === 1, r);

// 대회 개최
r = await as('player1', "select qz_create_contest('x', now()+interval '1 hour', now()+interval '2 hour')");
expect('응시자 개최 거절', !r.ok, r);
r = await as('setter1', "select qz_create_contest('x', now()-interval '1 minute', now()+interval '1 hour')");
expect('B5 과거 시작 거절', !r.ok, r);
r = await as('setter1', "select qz_create_contest('x', now()+interval '1 hour', now()+interval '1 hour 5 minutes')");
expect('B6 5분 거절', !r.ok, r);
r = await as('setter1', "select qz_create_contest('x', now()+interval '1 hour', now()+interval '26 hour')");
expect('B6 25시간 거절', !r.ok, r);
r = await as('setter1', "select qz_create_contest('경계24h', now()+interval '1 hour', now()+interval '25 hour')");
expect('B6 경계: 정확히 24시간 허용', r.ok, r);
r = await as('setter1', "select qz_create_contest('경계6m', now()+interval '1 hour', now()+interval '1 hour 6 minutes')");
expect('B6 경계: 정확히 6분 허용', r.ok, r);
r = await as('setter1', "select qz_create_contest('대회A', now()+interval '1 hour', now()+interval '2 hour') as id");
expect('대회 개최', r.ok, r);
const cid = r.rows?.[0]?.id;

const SRC = '태양계에서 가장 큰 행성은 목성이다. 지구는 태양에서 세 번째 행성이다. 화성은 붉은 행성이라 불린다. 금성은 가장 뜨거운 행성이다. 토성은 고리가 뚜렷하다. 수성은 태양에 가장 가깝다.';
r = await as('setter2', 'select qz_save_source($1, $2)', [cid, SRC]);
expect('B3 남의 대회 자료 저장 거절', !r.ok, r);
r = await as('setter1', 'select qz_save_source($1, $2)', [cid, SRC]);
expect('자료 저장', r.ok, r);
r = await as('player1', 'select source_text from qz_contests');
expect('응시자는 자료 열 읽기 거절', !r.ok, r);
r = await as(null, 'select id, title from qz_contests');
expect('외부인 대회 목록 읽기(시작 전 대회 포함)', r.ok && r.rows.some(x => x.title === '대회A'), r);
r = await as('setter2', 'select qz_get_source($1)', [cid]);
expect('C3 남의 자료 읽기 거절', !r.ok, r);

// 문항
const save = (u, body, choices, correct, crit, ev, src, qid = null) =>
  as(u, 'select qz_save_question($1,$2,$3,$4,$5,$6,$7,$8,$9) as id', [cid, qid, body, choices, correct, crit, ev, src, 'manual']);
r = await save('setter2', '남의 문항', ['a','b','c','d'], 1, '', '', '');
expect('B3 남의 대회 문항 저장 거절', !r.ok, r);

const bad1 = (await save('setter1', '가장 큰 행성은?', ['목성','토성','지구','화성'], 1, '', '태양계에서 가장 큰 행성은 목성이다.', '천문 자료')).rows[0].id;
const bad2 = (await save('setter1', '지구는 몇 번째?', ['1','2','3','4'], 3, '', '지구는 세 번째다.', '천문 자료')).rows[0].id;
const bad3 = (await save('setter1', '붉은 행성은?', ['화성','금성','목성','토성'], 1, '', '화성은 붉은 행성이라 불린다.', '')).rows[0].id;
const bad4 = (await save('setter1', '고리가 뚜렷한 행성은?', ['토성','토성 ','목성','지구'], 1, '', '토성은 고리가 뚜렷하다.', '천문 자료')).rows[0].id;
for (const [n, id] of [['최상급+기준 없음', bad1], ['근거가 자료에 없음', bad2], ['출처 없음', bad3], ['같은 선택지', bad4]]) {
  r = await as('setter1', 'select qz_set_approval($1, true)', [id]);
  expect(`B23 ${n} 승인 거절`, !r.ok && r.err.includes('막힘'), r);
}
const good = [];
const G = [
  ['태양계에서 크기로 가장 큰 행성은?', ['목성','토성','지구','화성'], 1, '지름 기준', '태양계에서 가장 큰 행성은 목성이다.'],
  ['태양에서 세 번째 행성은?', ['수성','금성','지구','화성'], 3, '', '지구는 태양에서 세 번째 행성이다.'],
  ['붉은 행성이라 불리는 것은?', ['화성','금성','목성','토성'], 1, '', '화성은 붉은 행성이라 불린다.'],
  ['고리가 뚜렷한 행성은?', ['수성','토성','지구','화성'], 2, '', '토성은 고리가 뚜렷하다.'],
  ['태양에 가장 가까운 행성은?', ['지구','금성','수성','화성'], 3, '거리 기준', '수성은 태양에 가장 가깝다.'],
];
for (const [b, ch, c, cr, ev] of G) {
  const id = (await save('setter1', b, ch, c, cr, ev, '천문 자료')).rows[0].id;
  good.push(id);
}
r = await as('setter1', 'select qz_set_approval($1, true)', [good[0]]);
expect('정상 문항 승인', r.ok, r);
for (const id of good.slice(1, 4)) await as('setter1', 'select qz_set_approval($1, true)', [id]);
r = await as('setter2', 'select qz_set_approval($1, true)', [good[4]]);
expect('남의 문항 승인 거절', !r.ok, r);
r = await as('player1', 'select * from qz_questions');
expect('응시자 문항 표 직접 읽기 거절', !r.ok, r);
r = await as(null, 'select correct_choice from qz_questions');
expect('B18 외부인 정답 읽기 거절', !r.ok, r);
r = await as('player1', "insert into qz_questions(contest_id, body, choices, correct_choice, approved) values ($1,'x','{a,b,c,d}',1,true)", [cid]);
expect('응시자 문항 직접 INSERT 거절', !r.ok, r);

// F1(code-reviewer): 승인한 뒤 자료를 바꾸면 근거가 자료에 없는 문항이 승인 상태로 남으면 안 됨(공고 2.5-3)
{
  const c2 = (await as('setter1', "select qz_create_contest('F1', now()+interval '1 hour', now()+interval '2 hour') as id")).rows[0].id;
  await as('setter1', 'select qz_save_source($1, $2)', [c2, '근거문장 하나가 여기 있다.']);
  const q2 = (await as('setter1', 'select qz_save_question($1,null,$2,$3,1::smallint,$4,$5,$6,$7) as id', [c2, 'F1 문항', ['a','b','c','d'], '', '근거문장 하나가 여기 있다.', '자료', 'manual'])).rows[0].id;
  await as('setter1', 'select qz_set_approval($1, true)', [q2]);
  await as('setter1', 'select qz_save_source($1, $2)', [c2, '전혀 다른 글']);
  const st = (await admin('select approved from qz_questions where id=$1', [q2]))[0].approved;
  expect('F1 자료를 바꾸면 근거가 사라진 승인 문항은 승인 취소됨', st === false, { approved: st });
}
// 시작 전 응시
r = await as('player1', 'select qz_start_attempt($1)', [cid]);
expect('B7 시작 전 응시 거절', !r.ok, r);

// 승인 4개 상태로 시작 → 거절 (시각을 관리자 권한으로 당김)
await admin("update qz_contests set starts_at = now() - interval '1 minute', ends_at = now() + interval '30 minutes' where id=$1", [cid]);
r = await as('player1', 'select qz_start_attempt($1)', [cid]);
expect('B8 승인 4개 응시 거절', !r.ok, r);
r = await as('setter1', 'select qz_set_approval($1, true)', [good[4]]);
expect('B9 시작 뒤 승인 거절', !r.ok, r);
r = await as('setter1', 'select qz_set_approval($1, false)', [good[0]]);
expect('B9 시작 뒤 승인 취소 거절', !r.ok, r);
r = await save('setter1', '새 문항', ['a','b','c','d'], 1, '', '', '');
expect('B9 시작 뒤 문항 추가 거절', !r.ok, r);
r = await as('setter1', 'select qz_delete_question($1)', [good[0]]);
expect('B9 시작 뒤 문항 삭제 거절', !r.ok, r);
r = await as('setter1', "select qz_update_contest($1,'x', now()+interval '1 hour', now()+interval '2 hour')", [cid]);
expect('B9 시작 뒤 시각 변경 거절', !r.ok, r);
r = await as('setter1', 'select qz_save_source($1, $2)', [cid, 'x']);
expect('B9 시작 뒤 자료 변경 거절', !r.ok, r);

// 5개 승인 상태로 만들고 응시
await admin('update qz_questions set approved = true where id = $1', [good[4]]);
r = await as('setter1', 'select qz_start_attempt($1)', [cid]);
expect('B2 출제자 응시 거절', !r.ok, r);
r = await as('player1', 'select qz_start_attempt($1) as id', [cid]);
expect('응시 시작', r.ok, r);
const a1 = r.rows?.[0]?.id;
r = await as('player1', 'select qz_start_attempt($1)', [cid]);
expect('B10 재응시 거절', !r.ok, r);

let v = (await as('player1', 'select qz_attempt_view($1) as v', [cid])).rows[0].v;
expect('응시 화면 문항 5개', v.questions.length === 5, v);
expect('응시 화면에 정답 없음', !JSON.stringify(v).includes('correct'), v);
expect('미승인 문항 없음(B4)', v.questions.every(q => good.includes(Number(q.question_id))), v.questions.map(q => q.question_id));
const v2 = (await as('player1', 'select qz_attempt_view($1) as v', [cid])).rows[0].v;
// 공고 2.2-7 "문항별 선택지 순서를 섞어": 한 응시 안에서 문항마다 선택지 순서가 같기만 하면 안 됨
const co1 = (await admin('select choice_orders from qz_attempts where contest_id=$1 order by id limit 1', [cid]))[0].choice_orders;
const perQ = new Set(Object.values(co1).map(JSON.stringify));
expect('B16b 문항별 선택지 순서가 모두 같지 않음(5문항)', perQ.size > 1, [...perQ]);
expect('F2 응시 화면의 no는 보이는 위치 1~4(섞기 전 번호를 보내지 않음)', v.questions.every(q => q.choices.map(c => c.no).join(',') === '1,2,3,4'), v.questions.map(q => q.choices.map(c => c.no)));
expect('B11 다시 열어도 같은 순서', JSON.stringify(v.questions) === JSON.stringify(v2.questions), null);

r = await as('player1', 'select qz_record_leave($1) as n', [a1]);
r = await as('player1', 'select qz_record_leave($1) as n', [a1]);
expect('B17 이탈 2번', r.ok && r.rows[0].n === 2, r);
r = await as('player2', 'select qz_record_leave($1)', [a1]);
expect('C2 남의 응시 이탈 기록 거절', !r.ok, r);
r = await as('player1', 'update qz_attempts set leave_count = 0');
expect('이탈 횟수 직접 UPDATE 거절', !r.ok, r);

// 응시자2, 3도 시작
const a2 = (await as('player2', 'select qz_start_attempt($1) as id', [cid])).rows[0].id;
const a3 = (await as('player3', 'select qz_start_attempt($1) as id', [cid])).rows[0].id;
const vv2 = (await as('player2', 'select qz_attempt_view($1) as v', [cid])).rows[0].v;
log(`참고 B16 섞기: 응시자1 순서 ${v.questions.map(q=>q.question_id)} / 응시자2 순서 ${vv2.questions.map(q=>q.question_id)}`);

// 정답 키
const key = Object.fromEntries((await admin('select id, correct_choice from qz_questions where id = any($1)', [good])).map(x => [x.id, x.correct_choice]));
// 제출은 화면 위치로 보냄: 응시마다 choice_orders에서 정답(섞기 전 번호)의 위치를 찾음
const posAnswers = async (attemptId, orig) => {
  const co = (await admin('select choice_orders from qz_attempts where id=$1', [attemptId]))[0].choice_orders;
  return Object.fromEntries(Object.entries(orig).map(([q, o]) => [q, co[q].indexOf(Number(o)) + 1]));
};
const allRightOrig = Object.fromEntries(good.map(id => [id, key[id]]));

const allRight = await posAnswers(a1, allRightOrig);
r = await as('player2', 'select qz_submit($1, $2)', [a1, JSON.stringify(allRight)]);
expect('C2 남의 응시 제출 거절', !r.ok, r);
r = await as('player1', 'select qz_submit($1, $2) as s', [a1, JSON.stringify(allRight)]);
expect('제출 5점', r.ok && r.rows[0].s.score === 5 && r.rows[0].s.is_late === false, r);
r = await as('player1', 'select qz_submit($1, $2)', [a1, JSON.stringify(allRight)]);
expect('B12 다시 제출 거절', !r.ok, r);
r = await as('player1', 'update qz_attempts set score = 99');
expect('B22 점수 직접 UPDATE 거절', !r.ok, r);
r = await as('player1', 'delete from qz_responses');
expect('답안 직접 DELETE 거절', !r.ok, r);
r = await as('player1', 'insert into qz_responses values ($1, $2, 1)', [a1, good[0]]);
expect('답안 직접 INSERT 거절', !r.ok, r);

// 내 답안(공개 전)
let m = (await as('player1', 'select qz_my_answers($1) as m', [cid])).rows[0].m;
expect('B19 공개 전 정답 없음', m.rows.every(x => x.correct_choice_text === null) && m.revealed === false && m.score === 5, m);
r = await as('player2', 'select qz_my_answers($1) as m', [cid]);
expect('B20 응시자2는 자기 응시(미제출)만', r.ok && r.rows[0].m.rows.length === 0 && r.rows[0].m.submitted === false, r);

// 지각: 응시자3의 started_at을 6분 전으로
await admin("update qz_attempts set started_at = now() - interval '315 seconds' where id = $1", [a3]);
const v3 = (await as('player3', 'select qz_attempt_view($1) as v', [cid])).rows[0].v;
expect('F16 제한 시간 지나도 문항 보임', v3.questions.length === 5, null);
r = await as('player3', 'select qz_submit($1, $2) as s', [a3, JSON.stringify(await posAnswers(a3, allRightOrig))]);
expect('B13 지각 0점', r.ok && r.rows[0].s.is_late === true && r.rows[0].s.score === 0, r);

// 동점: 응시자2도 5점, 풀이 시간을 응시자1과 같게 맞춤
await as('player2', 'select qz_submit($1, $2)', [a2, JSON.stringify(await posAnswers(a2, allRightOrig))]);
await admin('update qz_attempts set started_at = (select started_at from qz_attempts where id=$1), submitted_at = (select submitted_at from qz_attempts where id=$1) where id=$2', [a1, a2]);
let lb = (await as(null, 'select * from qz_leaderboard($1)', [cid])).rows;
log('순위표(외부인): ' + JSON.stringify(lb));
expect('B21 지각 제외, 2행', lb.length === 2, lb);
expect('B15 동점 같은 순위', lb.every(x => Number(x.rank) === 1), lb);
expect('순위표에 이메일 등 다른 열 없음', Object.keys(lb[0]).sort().join() === 'display_name,elapsed,rank,score', lb);

// 출제자 응시 목록
r = await as('setter1', 'select * from qz_contest_attempts($1)', [cid]);
expect('출제자 응시 목록 3행, 이탈 2', r.ok && r.rows.length === 3 && r.rows.some(x => x.leave_count === 2), r);
r = await as('setter2', 'select * from qz_contest_attempts($1)', [cid]);
expect('남의 대회 응시 목록 거절', !r.ok, r);
r = await as('player1', 'select * from qz_contest_attempts($1)', [cid]);
expect('응시자 응시 목록 거절', !r.ok, r);
r = await as('player1', 'select * from qz_setter_questions($1)', [cid]);
expect('응시자 출제자용 문항 읽기 거절', !r.ok, r);

// 정답 공개 뒤
await admin("update qz_contests set ends_at = now() - interval '301 seconds', starts_at = now() - interval '20 minutes' where id=$1", [cid]);
m = (await as('player1', 'select qz_my_answers($1) as m', [cid])).rows[0].m;
expect('공개 뒤 정답 보임', m.revealed === true && m.rows.every(x => x.correct_choice_text !== null), m);

// 외부인의 쓰기 함수 실행 거절
r = await as(null, 'select qz_start_attempt($1)', [cid]);
expect('외부인 응시 함수 실행 거절', !r.ok, r);
r = await as(null, "select qz_choose_role('setter','x')");
expect('외부인 역할 함수 실행 거절', !r.ok, r);
r = await as('newbie', 'select qz__own_contest($1)', [cid]);
expect('내부 도우미 함수 실행 거절', !r.ok, r);

log(`\n결과: 통과 ${pass}, 실패 ${fail}`);
