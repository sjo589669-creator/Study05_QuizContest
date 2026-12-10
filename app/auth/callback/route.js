// 깃허브 인증 뒤 Supabase가 이 주소로 돌려보냄. code를 로그인 세션으로 바꾸고 첫 화면으로 감(8장 8.5.1 슬라이드 10)
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL('/?r=' + encodeURIComponent('실패: 깃허브 로그인을 마치지 못함'), url.origin));
  }
  return NextResponse.redirect(new URL('/', url.origin));
}
