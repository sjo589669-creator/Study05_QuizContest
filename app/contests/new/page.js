// 대회 개최(공고 2.6.3). 시각 칸 값은 서버가 한국 시각으로 읽음(공고 2.6.10)
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { createContest } from '@/app/actions';
import Result from '@/components/Result';
import SubmitButton from '@/components/SubmitButton';

export const dynamic = 'force-dynamic';

export default async function NewContest({ searchParams }) {
  const sp = await searchParams;
  const { user, profile } = await getSession();
  if (!user) redirect('/?r=' + encodeURIComponent('막힘: 로그인이 필요함'));
  if (profile?.role !== 'setter') redirect('/?r=' + encodeURIComponent('막힘: 출제자만 대회를 개최할 수 있음'));
  return (
    <section>
      <Result text={sp?.r} />
      <h2>대회 개최</h2>
      <form action={createContest}>
        <label>대회 이름 <input data-testid="contest-title" type="text" name="title" maxLength={100} required /></label>
        <div className="row">
          <label>시작 시각(한국 시각) <input data-testid="contest-starts" type="datetime-local" name="starts_at" required /></label>
          <label>종료 시각(한국 시각) <input data-testid="contest-ends" type="datetime-local" name="ends_at" required /></label>
        </div>
        <p className="muted">시작 시각은 지금 이후, 대회 길이는 6분 이상 24시간 이하입니다.</p>
        <SubmitButton data-testid="contest-save" pendingText="저장 중…">저장</SubmitButton>
      </form>
    </section>
  );
}
