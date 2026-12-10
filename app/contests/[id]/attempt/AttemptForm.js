'use client';
// 문항 전체를 1개 화면에 보이고(공고 2.6.6), 화면을 벗어난 횟수를 기록함(공고 2.2-8).
// 제출은 제한 시간이 지나도 막지 않음. 지각 판단은 DB가 서버 시각으로 함(공고 2.2-5).
import { useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { recordLeave, submitAnswers } from '@/app/actions';

export default function AttemptForm({ contestId, view }) {
  const [leaves, setLeaves] = useState(view.leave_count);
  const away = useRef(false);
  // 서버 시각과 브라우저 시각의 차이를 보정해 남은 시간을 표시만 함
  // 서버 HTML에는 시간을 넣지 않고(null), 브라우저에 붙은 뒤 계산함: 서버와 브라우저의 Date.now()가 달라
  // 첫 화면 글이 어긋나면 React가 hydration 오류를 냄
  const skew = useRef(0);
  const deadline = new Date(view.deadline).getTime();
  const [left, setLeft] = useState(null);

  useEffect(() => {
    skew.current = new Date(view.server_now).getTime() - Date.now();
    const tick = () => setLeft(Math.max(0, Math.ceil((deadline - (Date.now() + skew.current)) / 1000)));
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [deadline, view.server_now]);

  useEffect(() => {
    // 탭이 숨겨지거나 창이 포커스를 잃으면 1번 기록. 돌아올 때까지 중복으로 세지 않음
    // 새로 고침이나 제출로 페이지를 떠날 때도 visibilitychange(hidden)가 오므로, 그때는 세지 않음
    let unloading = false;
    const onUnload = () => { unloading = true; };
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);
    const leave = async () => {
      if (unloading || away.current) return;
      away.current = true;
      const n = await recordLeave(view.attempt_id);
      if (typeof n === 'number') setLeaves(n);
    };
    const back = () => { if (document.visibilityState === 'visible' && document.hasFocus()) away.current = false; };
    const onVis = () => (document.visibilityState === 'hidden' ? leave() : back());
    window.addEventListener('blur', leave);
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('blur', leave);
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [view.attempt_id]);

  const mm = left === null ? '--' : String(Math.floor(left / 60)).padStart(2, '0');
  const ss = left === null ? '--' : String(left % 60).padStart(2, '0');

  return (
    <form action={submitAnswers}>
      <input type="hidden" name="contest_id" value={contestId} />
      <input type="hidden" name="attempt_id" value={view.attempt_id} />
      <section>
        <h2>응시 중 <span className="badge">남은 시간 {mm}:{ss}</span></h2>
        <p className="muted">응시 화면을 {leaves}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.</p>
        {left === 0 && <p className="muted">제한 시간이 지났습니다. 지금 제출하면 지각으로 기록되어 0점입니다.</p>}
      </section>
      {view.questions.map((q, i) => (
        <div className="card" key={q.question_id} data-testid="attempt-question">
          <p><strong>{i + 1}. {q.body}</strong></p>
          {q.choices.map((ch) => (
            <label className="choice" key={ch.no} data-testid="answer-choice">
              <input type="radio" name={`q_${q.question_id}`} value={ch.no} /> {ch.text}
            </label>
          ))}
        </div>
      ))}
      <SubmitButton />
    </form>
  );
}

// 제출 중에는 단추를 잠가 두 번 보내지 않게 함(리뷰 기타: 두 번째 "막힘: 이미 냈음"이 첫 결과를 덮는 일 방지)
function SubmitButton() {
  const { pending } = useFormStatus();
  return <button data-testid="submit-answers" type="submit" disabled={pending}>{pending ? '제출 중…' : '답안 제출'}</button>;
}
