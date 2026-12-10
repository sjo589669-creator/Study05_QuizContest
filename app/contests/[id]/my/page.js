// 내 답안(공고 2.6.7). 정답 공개 시각 전에는 정답과 정오에 관한 글을 두지 않음
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { fmtKst } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function MyAnswers({ params }) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  const { supabase, user } = await getSession();
  if (!user) redirect('/?r=' + encodeURIComponent('막힘: 로그인이 필요함'));
  const { data: m } = await supabase.rpc('qz_my_answers', { p_contest_id: id });

  return (
    <section data-testid="my-answers">
      <p><Link href={`/contests/${id}`}>← 대회 화면</Link></p>
      <h2>내 답안</h2>
      {!m && <p className="muted">이 대회에 응시하지 않았습니다.</p>}
      {m && !m.submitted && <p className="muted">아직 제출하지 않았습니다.</p>}
      {m?.submitted && (
        <>
          <p>내 점수: <span data-testid="my-score">{m.score}</span>{m.is_late ? ' (지각 제출)' : ''}</p>
          {!m.revealed && <p className="muted">문항별 결과와 정답은 {fmtKst(m.reveal_at)}에 공개됩니다.</p>}
          <table>
            <thead><tr><th>문항</th><th>내가 고른 선택지</th>{m.revealed && <th>정답</th>}</tr></thead>
            <tbody>
              {m.rows.map((row, i) => (
                <tr key={i} data-testid="my-answer-row">
                  <td>{row.body}</td>
                  <td data-testid="my-choice">{row.my_choice_text ?? '(고르지 않음)'}</td>
                  {m.revealed && <td data-testid="correct-choice">{row.correct_choice_text}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
