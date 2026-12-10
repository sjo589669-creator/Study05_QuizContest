// 서버 전용 Supabase 클라이언트. 공개 키 + 사용자의 로그인 쿠키로 요청하므로 RLS가 항상 걸림.
// secret 키는 쓰지 않음(DESIGN 1절, 8장 8.5.1).
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(list) {
          try { list.forEach(({ name, value, options }) => cookieStore.set(name, value, { ...options, httpOnly: true })); }
          catch { /* 서버 컴포넌트에서는 쿠키를 쓸 수 없음. proxy.js가 갱신함 */ }
        },
      },
    }
  );
}

// 로그인한 사용자와 그 사람의 qz_profiles 행(없으면 null)
export async function getSession() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase
    .from('qz_profiles').select('user_id, display_name, role').eq('user_id', user.id).maybeSingle();
  return { supabase, user, profile: profile ?? null };
}
