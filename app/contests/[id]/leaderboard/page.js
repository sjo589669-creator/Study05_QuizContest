// 순위표(공고 2.6.8). 외부인도 봄. 제한 시간 안에 제출한 응시만, 이메일 없이
import Link from 'next/link';
import { getSession } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function Leaderboard({ params }) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  const { supabase } = await getSession();
  const [{ data: c }, { data: rows, error }] = await Promise.all([
    supabase.from('qz_contests').select('id, title').eq('id', id).maybeSingle(),
    supabase.rpc('qz_leaderboard', { p_contest_id: id }),
  ]);
  return (
    <section>
      <p><Link href={`/contests/${id}`}>← 대회 화면</Link></p>
      <h2>순위표{c ? `: ${c.title}` : ''}</h2>
      {error && <p className="muted">순위표를 읽지 못했습니다.</p>}
      <table>
        <thead><tr><th>순위</th><th>이름</th><th>점수</th><th>풀이 시간(초)</th></tr></thead>
        <tbody>
          {(rows || []).map((r, i) => (
            <tr key={i} data-testid="leaderboard-row">
              <td data-testid="rank">{r.rank}</td>
              <td data-testid="name">{r.display_name}</td>
              <td data-testid="score">{r.score}</td>
              <td data-testid="elapsed">{r.elapsed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows?.length === 0 && <p className="muted">아직 제한 시간 안에 제출한 응시가 없습니다.</p>}
    </section>
  );
}
