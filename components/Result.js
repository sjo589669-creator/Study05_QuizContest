// 결과 안내(data-testid="result"). 글은 제출/지각/막힘/실패 가운데 하나로 시작함(공고 2.6.6)
export default function Result({ text }) {
  if (!text) return null;
  return <p className="result" data-testid="result">{text}</p>;
}
