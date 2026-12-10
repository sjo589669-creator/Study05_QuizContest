// AI 문항 초안(공고 2.5-1). 서버에서만 실행되며 OPENROUTER_API_KEY는 브라우저로 가지 않음(공고 2.7.1).
// AI가 조건을 어겨도 승인은 DB 함수(qz_set_approval)가 다시 검사하므로 승인되지 않음.
import 'server-only';

const PROMPT = `너는 퀴즈 문항 출제 도우미다. 아래 [자료]만 근거로 4지선다 문항 1개를 만든다.
지킬 것:
1. 근거 문장(evidence)은 [자료]에서 한 글자도 바꾸지 말고 그대로 복사한 문장이어야 한다.
2. 본문이나 선택지에 "가장, 최초, 최고, 제일, 최대, 최소"가 들어가면 판단 기준(criterion)에 무엇을 언제 기준으로 잰 것인지 적는다. 없으면 빈 문자열.
3. 근거의 출처(evidence_source)에는 자료를 어디서 가져왔는지 적는다. 자료에 출처가 보이지 않으면 "출제자가 붙여 넣은 자료"라고 적는다.
4. 선택지 4개는 서로 달라야 한다.
5. correct_choice는 정답 선택지의 번호(1~4)다.
JSON 객체 하나만 출력한다. 형식:
{"body": "...", "choices": ["...","...","...","..."], "correct_choice": 1, "criterion": "", "evidence": "...", "evidence_source": "..."}`;

export async function generateDraft(source) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('서버에 AI 키가 설정되지 않음');
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: PROMPT },
        { role: 'user', content: `[자료]\n${source.slice(0, 12000)}` },
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`AI 응답 오류 ${res.status}`);
  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content || '';
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('AI 응답이 JSON이 아님');
  const d = JSON.parse(m[0]);
  const choices = Array.isArray(d.choices) ? d.choices.map((x) => String(x ?? '').trim()) : [];
  const correct = Number(d.correct_choice);
  if (!d.body || choices.length !== 4 || !(correct >= 1 && correct <= 4)) {
    throw new Error('AI 응답의 형식이 맞지 않음');
  }
  return {
    body: String(d.body).trim(),
    choices,
    correct_choice: correct,
    criterion: String(d.criterion ?? '').trim(),
    evidence: String(d.evidence ?? '').trim(),
    evidence_source: String(d.evidence_source ?? '').trim(),
  };
}
