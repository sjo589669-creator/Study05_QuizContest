// 첫 로그인 뒤 역할 선택(공고 2.1). 한 번 정하면 바꿀 수 없음
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { chooseRole } from '@/app/actions';
import Result from '@/components/Result';
import SubmitButton from '@/components/SubmitButton';

export const dynamic = 'force-dynamic';

export default async function RolePage({ searchParams }) {
  const sp = await searchParams;
  const { user, profile } = await getSession();
  if (!user) redirect('/');
  if (profile) redirect('/');
  const meta = user.user_metadata || {};
  const suggested = meta.user_name || meta.preferred_username || meta.name || '';
  return (
    <section>
      <Result text={sp?.r} />
      <h2>역할 선택</h2>
      <p className="muted">역할은 한 번 정하면 바꿀 수 없습니다. 출제자는 응시할 수 없습니다.</p>
      <form action={chooseRole}>
        <label>표시 이름(순위표에 보임) <input type="text" name="display_name" defaultValue={suggested} maxLength={40} required /></label>
        <label><input type="radio" name="role" value="setter" required /> 출제자: 대회를 개최하고 문항을 등록함</label>
        <label><input type="radio" name="role" value="player" /> 응시자: 대회에 응시함</label>
        <SubmitButton>이 역할로 정하기</SubmitButton>
      </form>
    </section>
  );
}
