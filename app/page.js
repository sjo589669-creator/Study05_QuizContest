// 첫 화면: 로그인 칸과 대회 목록(공고 2.6.1). 외부인도 대회 목록을 봄
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { signInWithEmail, signInWithGithub, signOut } from '@/app/actions';
import { fmtKst, contestStatus } from '@/lib/time';
import Result from '@/components/Result';
import SubmitButton from '@/components/SubmitButton';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getSession();
  if (user && !profile) redirect('/role');

  // 대회 목록: 시작 전, 진행 중, 끝난 대회를 개수 제한 없이 모두(공고 2.6.1)
  const { data: contests, error } = await supabase
    .from('qz_contests').select('id, title, starts_at, ends_at').order('starts_at', { ascending: false });

  return (
    <>
      <Result text={sp?.r} />
      <section>
        <h2>로그인</h2>
        {user ? (
          <div>
            <p>{profile.display_name}<span className="badge">{profile.role === 'setter' ? '출제자' : '응시자'}</span></p>
            <form action={signOut}><SubmitButton data-testid="logout">로그아웃</SubmitButton></form>
          </div>
        ) : (
          <div>
            <form action={signInWithEmail}>
              <label>이메일 <input data-testid="login-email" type="email" name="email" autoComplete="username" required /></label>
              <label>비밀번호 <input data-testid="login-password" type="password" name="password" autoComplete="current-password" required /></label>
              <SubmitButton data-testid="login-submit" pendingText="로그인 중…">로그인</SubmitButton>
            </form>
            <form action={signInWithGithub}>
              <SubmitButton data-testid="login-github" className="secondary">깃허브로 로그인</SubmitButton>
            </form>
            <p className="muted">로그인하지 않아도 대회 목록, 대회 화면, 순위표를 볼 수 있습니다.</p>
          </div>
        )}
      </section>

      <section>
        <h2>대회 목록</h2>
        {profile?.role === 'setter' && (
          <p><Link data-testid="contest-new" href="/contests/new">+ 새 대회 개최</Link></p>
        )}
        {error && <p className="muted">대회 목록을 읽지 못했습니다.</p>}
        {contests?.length === 0 && <p className="muted">아직 대회가 없습니다.</p>}
        <ul className="list">
          {contests?.map((c) => (
            <li key={c.id}>
              <Link data-testid="contest-link" href={`/contests/${c.id}`}>{c.title}</Link>
              <span className="badge">{contestStatus(c)}</span>
              <div className="muted">{fmtKst(c.starts_at)} ~ {fmtKst(c.ends_at)}</div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
