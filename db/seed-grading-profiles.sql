-- 채점용 계정 5개의 qz_profiles 행(공고 4.2-1). 계정(이메일·비밀번호)은 Supabase 대시보드 Users에서 Auto Confirm으로 만듦.
-- 비밀번호는 이 파일과 저장소 어디에도 쓰지 않음.
insert into public.qz_profiles (user_id, display_name, role)
select u.id, v.display_name, v.role
  from auth.users u
  join (values
    ('haewoong150+setter1@gmail.com', '출제자1', 'setter'),
    ('haewoong150+setter2@gmail.com', '출제자2', 'setter'),
    ('haewoong150+player1@gmail.com', '응시자1', 'player'),
    ('haewoong150+player2@gmail.com', '응시자2', 'player'),
    ('haewoong150+player3@gmail.com', '응시자3', 'player')
  ) as v(email, display_name, role) on u.email = v.email
on conflict (user_id) do nothing;

-- 확인: 5행, 역할·표시 이름, 메일 확인(가입 확인) 여부
select u.email, p.display_name, p.role, (u.email_confirmed_at is not null) as confirmed
  from public.qz_profiles p join auth.users u on u.id = p.user_id
 where u.email like 'haewoong150+%'
 order by p.role desc, u.email;
