-- 👋 회원 탈퇴 (D390): 지금 로그인한 본인 계정 하나만 지워요. 번호를 받지 않아서 남의 계정은 지울 수 없어요.
-- 계정에 딸린 것(profiles · user_settings · workspaces와 그 안의 것)은 이어진 설정(on delete cascade)대로 함께 지워져요.
create function public.delete_me()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

-- 로그인한 사람만 부를 수 있어요
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
