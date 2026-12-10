// 응시 화면(공고 2.6.6). 새로 고치거나 다시 들어와도 같은 응시를 이어 풂(공고 2.2-4)
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import Result from '@/components/Result';
import AttemptForm from './AttemptForm';

export const dynamic = 'force-dynamic';

export default async function AttemptPage({ params, searchParams }) {
  const { id: rawId } = await params;
  const sp = await searchParams;
  const id = Number(rawId);
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/?r=' + encodeURIComponent('막힘: 로그인이 필요함'));
  if (profile?.role !== 'player') redirect(`/contests/${id}?r=` + encodeURIComponent('막힘: 응시자만 응시할 수 있음'));
  const { data: view } = await supabase.rpc('qz_attempt_view', { p_contest_id: id });
  if (!view) redirect(`/contests/${id}`);

  return (
    <>
      <Result text={sp?.r} />
      <p><Link href={`/contests/${id}`}>← 대회 화면</Link></p>
      {view.submitted_at ? (
        <section>
          <h2>제출을 마쳤습니다</h2>
          <p>{view.is_late ? '제한 시간이 지난 뒤 제출해 0점으로 기록되었습니다.' : `점수: ${view.score}`}</p>
          <p className="muted">응시 화면을 {view.leave_count}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.</p>
          <p><Link href={`/contests/${id}/my`}>내 답안 보기</Link> · <Link href={`/contests/${id}/leaderboard`}>순위표</Link></p>
        </section>
      ) : (
        <AttemptForm contestId={id} view={view} />
      )}
    </>
  );
}
