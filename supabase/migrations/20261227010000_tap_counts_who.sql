-- 🙋 만든 사람과 사용자를 나눠 세기 (D333). 누구인지가 아니라 둘 중 어느 쪽인지만 저장해요.
alter table public.tap_counts
  add column who text not null default '구분 전' check (who in ('사용자', '만든 사람', '구분 전'));
alter table public.tap_counts drop constraint tap_counts_pkey;
alter table public.tap_counts add primary key (day, who, screen, device, name);

-- p_who를 안 보내는 옛 화면도 계속 셀 수 있게 기본값을 둬요
drop function public.count_taps(text, text, jsonb);
create function public.count_taps(p_screen text, p_device text, p_taps jsonb, p_who text default '구분 전')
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
    or p_who is null or p_who not in ('사용자', '만든 사람', '구분 전')
    or jsonb_typeof(p_taps) <> 'object'
    or (select count(*) from jsonb_object_keys(p_taps)) > 40
    or (select count(*) from public.tap_counts where day = d) > 3000 then
    return;
  end if;
  insert into public.tap_counts as t (day, who, screen, device, name, taps)
  select d, p_who, p_screen, p_device, e.key, least(e.value::text::int, 50)
  from jsonb_each(p_taps) e
  where jsonb_typeof(e.value) = 'number' and e.value::text ~ '^[1-9][0-9]{0,3}$' and char_length(e.key) <= 30
  order by e.key
  on conflict (day, who, screen, device, name) do update set taps = t.taps + excluded.taps;
end;
$$;
revoke all on function public.count_taps(text, text, jsonb, text) from public, authenticated;
grant execute on function public.count_taps(text, text, jsonb, text) to anon;

-- 📊 견줘 보기: 횟수가 많이 달라도 비교되게, 각자 안에서 차지하는 비율(%)도 같이 보여요
create view public.tap_compare with (security_invoker = true) as
with s as (
  select screen, name, name = '화면 열기' as opened,
    coalesce(sum(taps) filter (where who = '사용자'), 0) as u,
    coalesce(sum(taps) filter (where who = '만든 사람'), 0) as m
  from public.tap_counts
  group by screen, name
)
select screen as "화면", name as "버튼", u as "사용자 횟수", m as "만든 사람 횟수",
  round(100.0 * u / nullif(sum(u) over (partition by opened), 0), 1) as "사용자 비율",
  round(100.0 * m / nullif(sum(m) over (partition by opened), 0), 1) as "만든 사람 비율"
from s
where u + m > 0
order by opened desc, u desc, m desc;
revoke all on public.tap_compare from anon, authenticated;
