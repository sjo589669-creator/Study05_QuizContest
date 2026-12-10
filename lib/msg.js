// DB 함수가 낸 오류를 result 글로 바꿈. 금지한 요청은 "막힘"으로 시작(공고 2.6.6)
// 우리 함수가 낸 "막힘: …"만 그대로 보이고, 그 밖의 DB 오류(테이블·제약 이름 등)는 일반 문구로 바꿈(리뷰 F4)
export function blocked(error) {
  const m = (error?.message || '').split('\n')[0];
  if (m.startsWith('막힘')) return m;
  if (error?.code === '42501') return '막힘: 권한이 없는 요청임';
  return '막힘: 요청을 처리하지 못함. 입력한 값을 확인하세요';
}
