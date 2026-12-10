'use client';
// 서버 액션을 보내는 단추. 처리 중에는 잠가서 두 번 보내지 않게 함
// (같은 문항이 두 번 저장되거나, 두 번째 요청의 "막힘"이 첫 결과를 덮는 일 방지)
import { useFormStatus } from 'react-dom';

export default function SubmitButton({ children, pendingText, ...props }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} {...props}>
      {pending && pendingText ? pendingText : children}
    </button>
  );
}
