// 대회 화면(공고 2.6.1·2.6.4~2.6.6). 문항 넣기, 승인, 응시 시작 단추가 여기 있음
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { fmtKst, contestStatus, toKstInput } from '@/lib/time';
import {
  saveSource, aiDraft, saveQuestion, setApproval, deleteQuestion, startAttempt, updateContest,
} from '@/app/actions';
import Result from '@/components/Result';
import SubmitButton from '@/components/SubmitButton';

export const dynamic = 'force-dynamic';

export default async function ContestPage({ params, searchParams }) {
  const { id: rawId } = await params;
  const sp = await searchParams;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const { supabase, profile } = await getSession();

  const { data: c } = await supabase
    .from('qz_contests').select('id, setter_id, title, starts_at, ends_at').eq('id', id).maybeSingle();
  if (!c) notFound();

  const status = contestStatus(c);
  const isOwner = profile?.role === 'setter' && profile.user_id === c.setter_id;
  const isPlayer = profile?.role === 'player';
  const editable = isOwner && status === '시작 전';

  // 7장 방식: 출제자 본인에게만 자료와 문항(정답 포함)을 읽어 보냄. DB 함수도 본인인지 다시 검사함
  let source = '', questions = [];
  if (isOwner) {
    const [s, q] = await Promise.all([
      supabase.rpc('qz_get_source', { p_contest_id: id }),
      supabase.rpc('qz_setter_questions', { p_contest_id: id }),
    ]);
    source = s.data || '';
    questions = q.data || [];
  }
  let myAttempt = null;
  if (isPlayer) {
    const { data } = await supabase.rpc('qz_attempt_view', { p_contest_id: id });
    myAttempt = data;
  }
  const approvedCount = questions.filter((q) => q.approved).length;

  return (
    <>
      <Result text={sp?.r} />
      <section>
        <h1>{c.title} <span className="badge">{status}</span></h1>
        <p>시작 시각: {fmtKst(c.starts_at)}<br />종료 시각: {fmtKst(c.ends_at)}</p>
        <p className="muted">응시 제한 시간은 5분입니다. 정답은 종료 시각에 제한 시간을 더한 시각 뒤에 공개됩니다.</p>
        <p>
          <Link data-testid="leaderboard-link" href={`/contests/${id}/leaderboard`}>순위표</Link>
          {isPlayer && <> · <Link data-testid="my-answers-link" href={`/contests/${id}/my`}>내 답안</Link></>}
          {isOwner && <> · <Link href={`/contests/${id}/attempts`}>응시 목록</Link></>}
        </p>
      </section>

      {isPlayer && (
        <section>
          <h2>응시</h2>
          {myAttempt ? (
            <p>
              {myAttempt.submitted_at ? '이미 제출했습니다. ' : '응시 중입니다. '}
              <Link href={`/contests/${id}/attempt`}>{myAttempt.submitted_at ? '응시 화면 보기' : '이어 풀기'}</Link>
            </p>
          ) : status === '진행 중' ? (
            <form action={startAttempt}>
              <input type="hidden" name="contest_id" value={id} />
              <p className="muted">한 대회에 한 번만 응시할 수 있고, 시작하면 다시 시작할 수 없습니다.</p>
              <SubmitButton data-testid="start-attempt">응시 시작</SubmitButton>
            </form>
          ) : (
            <p className="muted">{status === '시작 전' ? '시작 시각부터 응시할 수 있습니다.' : '종료된 대회입니다.'}</p>
          )}
        </section>
      )}

      {isOwner && (
        <>
          <section>
            <h2>대회 관리 <span className="badge">승인 문항 {approvedCount}개</span></h2>
            {!editable && <p className="muted">시작 시각이 지난 대회는 문항, 정답, 시각을 고칠 수 없습니다.</p>}
            {editable && (
              <details>
                <summary>대회 이름과 시각 고치기</summary>
                <form action={updateContest}>
                  <input type="hidden" name="contest_id" value={id} />
                  <label>대회 이름 <input type="text" name="title" defaultValue={c.title} required /></label>
                  <div className="row">
                    <label>시작 시각 <input type="datetime-local" name="starts_at" defaultValue={toKstInput(c.starts_at)} required /></label>
                    <label>종료 시각 <input type="datetime-local" name="ends_at" defaultValue={toKstInput(c.ends_at)} required /></label>
                  </div>
                  <SubmitButton>저장</SubmitButton>
                </form>
              </details>
            )}
          </section>

          {editable && (
            <section>
              <h2>대회의 자료</h2>
              <form action={saveSource}>
                <input type="hidden" name="contest_id" value={id} />
                <label>자료(글을 붙여 넣음) <textarea data-testid="source-text" name="source_text" defaultValue={source} /></label>
                <SubmitButton data-testid="source-save">자료 저장</SubmitButton>
                <SubmitButton data-testid="ai-draft" formAction={aiDraft} className="secondary" pendingText="처리 중…">AI 초안 만들기</SubmitButton>
              </form>
            </section>
          )}

          {editable && (
            <section id="manual">
              <h2>문항 넣기</h2>
              <form action={saveQuestion}>
                <input type="hidden" name="contest_id" value={id} />
                <label>본문 <textarea data-testid="question-body" name="body" required /></label>
                {[1, 2, 3, 4].map((k) => (
                  <label key={k}>선택지 {k} <input data-testid={`question-choice-${k}`} type="text" name={`choice_${k}`} required /></label>
                ))}
                <label>정답 번호
                  <select data-testid="question-correct" name="correct" defaultValue="1">
                    {[1, 2, 3, 4].map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </label>
                <label>판단 기준(최상급 표현이 있으면 필수) <input data-testid="question-criterion" type="text" name="criterion" /></label>
                <label>근거 문장(자료에서 그대로) <textarea data-testid="question-evidence" name="evidence" /></label>
                <label>근거의 출처 <input data-testid="question-evidence-source" type="text" name="evidence_source" /></label>
                <SubmitButton data-testid="question-save">문항 저장(초안)</SubmitButton>
              </form>
            </section>
          )}

          <section>
            <h2>문항과 초안</h2>
            {questions.length === 0 && <p className="muted">아직 문항이 없습니다.</p>}
            {questions.map((q) => (
              <div className="card" key={q.id}>
                <p><strong>{q.body}</strong>
                  <span className="badge">{q.approved ? '승인됨' : '초안'}</span>
                  <span className="badge">{q.origin === 'ai' ? 'AI' : '손으로'}</span></p>
                <ol>{q.choices.map((ch, i) => <li key={i}>{ch}{i + 1 === q.correct_choice ? ' ← 정답' : ''}</li>)}</ol>
                <p className="muted">판단 기준: {q.criterion || '(없음)'}<br />근거 문장: {q.evidence || '(없음)'}<br />근거의 출처: {q.evidence_source || '(없음)'}</p>
                {editable && (
                  <div className="row" style={{ flex: 'none' }}>
                    <form action={setApproval}>
                      <input type="hidden" name="contest_id" value={id} />
                      <input type="hidden" name="question_id" value={q.id} />
                      <input type="hidden" name="approve" value={q.approved ? 'false' : 'true'} />
                      {q.approved
                        ? <SubmitButton className="secondary">승인 취소</SubmitButton>
                        : <SubmitButton data-testid="question-approve">승인</SubmitButton>}
                    </form>
                    <form action={deleteQuestion}>
                      <input type="hidden" name="contest_id" value={id} />
                      <input type="hidden" name="question_id" value={q.id} />
                      <SubmitButton className="secondary">삭제</SubmitButton>
                    </form>
                  </div>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
