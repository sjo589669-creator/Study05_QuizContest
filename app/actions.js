'use server';
// 서버 액션. 7장 방식: 서버 코드가 로그인한 사용자와 역할을 먼저 확인함.
// 8장 방식: 그 뒤 DB 함수가 auth.uid(), 역할, now()로 다시 검사함(DESIGN 1절).
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSession } from '@/lib/supabase/server';
import { parseKst } from '@/lib/time';
import { blocked } from '@/lib/msg';
import { generateDraft } from '@/lib/ai';

const go = (path, r) => redirect(r ? `${path}${path.includes('?') ? '&' : '?'}r=${encodeURIComponent(r)}` : path);
const idOf = (fd, k = 'contest_id') => {
  const n = Number(fd.get(k));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

// ---------- 로그인 ----------
export async function signInWithEmail(fd) {
  const { supabase } = await getSession();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(fd.get('email') || '').trim(),
    password: String(fd.get('password') || ''),
  });
  if (error) go('/', '실패: 로그인하지 못함. 이메일과 비밀번호를 확인하세요');
  go('/');
}

export async function signInWithGithub() {
  const { supabase } = await getSession();
  const h = await headers();
  const origin = h.get('origin') || `${h.get('x-forwarded-proto') || 'https'}://${h.get('host')}`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data?.url) go('/', '실패: 깃허브 로그인을 시작하지 못함');
  redirect(data.url);
}

export async function signOut() {
  const { supabase } = await getSession();
  await supabase.auth.signOut();
  go('/');
}

// ---------- 역할 (공고 2.1) ----------
export async function chooseRole(fd) {
  const { supabase, user, profile } = await getSession();
  if (!user) go('/', '막힘: 로그인이 필요함');
  if (profile) go('/', '막힘: 역할은 한 번 정하면 바꿀 수 없음');
  const role = String(fd.get('role') || '');
  const name = String(fd.get('display_name') || '').trim();
  if (!['setter', 'player'].includes(role) || !name) go('/role', '막힘: 역할과 이름을 모두 넣어야 함');
  const { error } = await supabase.rpc('qz_choose_role', { p_role: role, p_display_name: name });
  if (error) go('/role', blocked(error));
  go('/');
}

// ---------- 대회 (공고 2.2-1·3) ----------
async function requireSetter() {
  const s = await getSession();
  if (!s.user) go('/', '막힘: 로그인이 필요함');
  if (s.profile?.role !== 'setter') go('/', '막힘: 출제자만 할 수 있음');
  return s;
}

export async function createContest(fd) {
  const { supabase } = await requireSetter();
  const starts = parseKst(fd.get('starts_at'));
  const ends = parseKst(fd.get('ends_at'));
  if (!starts || !ends) go('/contests/new', '막힘: 시작 시각과 종료 시각을 넣어야 함');
  const { data, error } = await supabase.rpc('qz_create_contest', {
    p_title: String(fd.get('title') || ''), p_starts: starts, p_ends: ends,
  });
  if (error) go('/contests/new', blocked(error));
  go(`/contests/${data}`, '제출: 대회를 개최함');
}

export async function updateContest(fd) {
  const { supabase } = await requireSetter();
  const id = idOf(fd);
  const { error } = await supabase.rpc('qz_update_contest', {
    p_contest_id: id, p_title: String(fd.get('title') || ''),
    p_starts: parseKst(fd.get('starts_at')), p_ends: parseKst(fd.get('ends_at')),
  });
  go(`/contests/${id}`, error ? blocked(error) : '제출: 대회 정보를 저장함');
}

export async function saveSource(fd) {
  const { supabase } = await requireSetter();
  const id = idOf(fd);
  const { error } = await supabase.rpc('qz_save_source', { p_contest_id: id, p_text: String(fd.get('source_text') || '') });
  go(`/contests/${id}`, error ? blocked(error) : '제출: 자료를 저장함');
}

// ---------- 문항 (공고 2.2-1·2, 2.5) ----------
export async function saveQuestion(fd) {
  const { supabase } = await requireSetter();
  const id = idOf(fd);
  const choices = [1, 2, 3, 4].map((k) => String(fd.get(`choice_${k}`) || '').trim());
  const correct = Number(fd.get('correct'));
  const { error } = await supabase.rpc('qz_save_question', {
    p_contest_id: id, p_question_id: null,
    p_body: String(fd.get('body') || ''), p_choices: choices, p_correct: correct,
    p_criterion: String(fd.get('criterion') || ''), p_evidence: String(fd.get('evidence') || ''),
    p_evidence_source: String(fd.get('evidence_source') || ''), p_origin: 'manual',
  });
  go(`/contests/${id}`, error ? blocked(error) : '제출: 문항을 초안으로 저장함');
}

export async function setApproval(fd) {
  const { supabase } = await requireSetter();
  const id = idOf(fd);
  const qid = idOf(fd, 'question_id');
  const approve = fd.get('approve') === 'true';
  const { error } = await supabase.rpc('qz_set_approval', { p_question_id: qid, p_approve: approve });
  go(`/contests/${id}`, error ? blocked(error) : approve ? '제출: 문항을 승인함' : '제출: 승인을 취소함');
}

export async function deleteQuestion(fd) {
  const { supabase } = await requireSetter();
  const id = idOf(fd);
  const { error } = await supabase.rpc('qz_delete_question', { p_question_id: idOf(fd, 'question_id') });
  go(`/contests/${id}`, error ? blocked(error) : '제출: 문항을 삭제함');
}

// AI 초안 (공고 2.5-1·2). 먼저 자료를 저장하고, 그 자료로 초안을 만듦
export async function aiDraft(fd) {
  const { supabase } = await requireSetter();
  const id = idOf(fd);
  const source = String(fd.get('source_text') || '');
  const saved = await supabase.rpc('qz_save_source', { p_contest_id: id, p_text: source });
  if (saved.error) go(`/contests/${id}`, blocked(saved.error));
  const MANUAL = ' 아래 "문항 넣기" 칸에 손으로 문항을 넣어 주세요.';
  if (!source.trim()) go(`/contests/${id}`, `실패: 자료가 비어 있음.${MANUAL}`);
  let draft;
  try {
    draft = await generateDraft(source);
  } catch (e) {
    go(`/contests/${id}`, `실패: AI 초안을 만들지 못함(${String(e.message || e).slice(0, 80)}).${MANUAL}`);
  }
  const { error } = await supabase.rpc('qz_save_question', {
    p_contest_id: id, p_question_id: null, p_body: draft.body, p_choices: draft.choices,
    p_correct: draft.correct_choice, p_criterion: draft.criterion, p_evidence: draft.evidence,
    p_evidence_source: draft.evidence_source, p_origin: 'ai',
  });
  // AI가 만든 초안을 DB가 받지 않은 경우도 AI 초안 실패로 알리고 손으로 넣는 칸을 안내함(공고 2.6.4 ai-draft)
  if (error) go(`/contests/${id}`, `실패: AI 초안을 저장하지 못함(${blocked(error).replace(/^막힘: /, '')}).${MANUAL}`);
  go(`/contests/${id}`, '제출: AI 초안을 만듦. 승인 전에 내용을 확인하세요');
}

// ---------- 응시 (공고 2.2-3~8) ----------
async function requirePlayer() {
  const s = await getSession();
  if (!s.user) go('/', '막힘: 로그인이 필요함');
  if (s.profile?.role !== 'player') return { ...s, notPlayer: true };
  return s;
}

export async function startAttempt(fd) {
  const s = await requirePlayer();
  const id = idOf(fd);
  if (s.notPlayer) go(`/contests/${id}`, '막힘: 응시자만 응시할 수 있음');
  const { error } = await s.supabase.rpc('qz_start_attempt', { p_contest_id: id });
  if (error) {
    // 이미 시작한 응시가 있으면 새 응시가 아니라 같은 응시를 이어 풂(공고 2.2-4)
    const { data: view } = await s.supabase.rpc('qz_attempt_view', { p_contest_id: id });
    if (view) go(`/contests/${id}/attempt`, blocked(error));
    go(`/contests/${id}`, blocked(error));
  }
  go(`/contests/${id}/attempt`);
}

export async function recordLeave(attemptId) {
  const s = await requirePlayer();
  if (s.notPlayer) return null;
  const { data, error } = await s.supabase.rpc('qz_record_leave', { p_attempt_id: Number(attemptId) });
  return error ? null : data;
}

export async function submitAnswers(fd) {
  const s = await requirePlayer();
  const id = idOf(fd);
  if (s.notPlayer) go(`/contests/${id}`, '막힘: 응시자만 제출할 수 있음');
  const answers = {};
  for (const [k, v] of fd.entries()) {
    const m = /^q_(\d+)$/.exec(k);
    if (m && ['1', '2', '3', '4'].includes(String(v))) answers[m[1]] = Number(v);
  }
  const { data, error } = await s.supabase.rpc('qz_submit', {
    p_attempt_id: idOf(fd, 'attempt_id'), p_answers: answers,
  });
  if (error) go(`/contests/${id}/attempt`, blocked(error));
  if (data.is_late) go(`/contests/${id}/attempt`, '지각: 제한 시간이 지나 낸 답안이므로 0점으로 기록함');
  go(`/contests/${id}/attempt`, `제출: 점수 ${data.score}`);
}
