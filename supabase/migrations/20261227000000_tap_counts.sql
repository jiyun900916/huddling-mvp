-- 👆 버튼 횟수 (D333): 날짜 · 화면 · 기기 · 버튼 이름별 숫자만. 누가 눌렀는지는 저장하지 않아요.
create table public.tap_counts (
  day date not null,
  screen text not null,
  device text not null check (device in ('폰', 'PC')),
  name text not null check (char_length(name) <= 30),
  taps bigint not null default 0,
  primary key (day, screen, device, name)
);

alter table public.tap_counts enable row level security;
-- 정책이 없어서 사이트에서는 읽거나 고칠 수 없어요. 결과는 Supabase 대시보드에서 봐요.
revoke all on public.tap_counts from anon, authenticated;

create function public.count_taps(p_screen text, p_device text, p_taps jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if p_screen not in ('홈', '소개', '프로젝트 자료', '보드', '일정', '그 밖의 화면')
    or p_device not in ('폰', 'PC')
    or jsonb_typeof(p_taps) <> 'object'
    or (select count(*) from jsonb_object_keys(p_taps)) > 40
    or (select count(*) from public.tap_counts where day = d) > 1500 then
    return;
  end if;
  insert into public.tap_counts as t (day, screen, device, name, taps)
  select d, p_screen, p_device, e.key, least(e.value::text::int, 50)
  from jsonb_each(p_taps) e
  where jsonb_typeof(e.value) = 'number' and e.value::text ~ '^[1-9][0-9]{0,3}$' and char_length(e.key) <= 30
  order by e.key
  on conflict (day, screen, device, name) do update set taps = t.taps + excluded.taps;
end;
$$;

revoke all on function public.count_taps(text, text, jsonb) from public, authenticated;
grant execute on function public.count_taps(text, text, jsonb) to anon;
