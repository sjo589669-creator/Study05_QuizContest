// 출제자의 응시 목록(공고 2.2-8, 2.6.1). 응시마다 화면을 벗어난 횟수를 봄
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { fmtKst } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function Attempts({ params }) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/?r=' + encodeURIComponent('막힘: 로그인이 필요함'));
  if (profile?.role !== 'setter') redirect(`/contests/${id}?r=` + encodeURIComponent('막힘: 출제자만 볼 수 있음'));
  const { data: rows, error } = await supabase.rpc('qz_contest_attempts', { p_contest_id: id });
  if (error) redirect(`/contests/${id}?r=` + encodeURIComponent('막힘: 자기 대회의 응시 목록만 볼 수 있음'));
  return (
    <section>
      <p><Link href={`/contests/${id}`}>← 대회 화면</Link></p>
      <h2>응시 목록</h2>
      <table>
        <thead><tr><th>이름</th><th>시작</th><th>제출</th><th>화면을 벗어난 횟수</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{r.display_name}</td>
              <td>{fmtKst(r.started_at)}</td>
              <td>{r.submitted_at ? `${fmtKst(r.submitted_at)}${r.is_late ? ' (지각)' : ''}` : '미제출'}</td>
              <td data-testid="leave-count">{r.leave_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="muted">아직 응시가 없습니다.</p>}
    </section>
  );
}
