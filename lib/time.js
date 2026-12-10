// 시각 칸 값을 한국 시각으로 읽음(공고 2.6.10).
// "2026-12-15T09:00"처럼 시차 표시가 없으면 +09:00을 붙이고, 시차가 있으면 그대로 읽음.
export function parseKst(value) {
  const v = String(value ?? '').trim();
  if (!v) return null;
  const hasOffset = /([zZ]|[+-]\d\d:?\d\d)$/.test(v) && /T/.test(v);
  let s = v.replace(' ', 'T');
  if (!hasOffset) {
    if (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s)) s += ':00';
    s += '+09:00';
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function fmtKst(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
}

export function contestStatus(c, now = Date.now()) {
  const s = new Date(c.starts_at).getTime(), e = new Date(c.ends_at).getTime();
  if (now < s) return '시작 전';
  if (now <= e) return '진행 중';
  return '끝남';
}

// datetime-local 칸의 기본값(한국 시각, "YYYY-MM-DDTHH:mm")
export function toKstInput(ts) {
  const d = new Date(new Date(ts).getTime() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}
