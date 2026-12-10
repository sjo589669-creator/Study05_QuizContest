// DB 함수가 낸 오류를 result 글로 바꿈. 금지한 요청은 "막힘"으로 시작(공고 2.6.6)
export function blocked(error) {
  const m = (error?.message || '알 수 없는 오류').split('\n')[0];
  return m.startsWith('막힘') ? m : `막힘: ${m}`;
}
