-- 리픽 로그인 · 동기화 데이터베이스 (D218 · docs/11_login-sync.md)
-- Supabase 대시보드 → SQL Editor에 통째로 붙여 넣고 [Run] 한 번. 여러 번 돌려도 안전하게 만들었어요.
--
-- 큰 틀: 사람(profiles) → 작업 공간(workspaces) → 구성원(workspace_members, 역할)
--        → 프로젝트(projects) · 자료(items) · 프로젝트-자료 연결(project_items) · 보드(boards) · 스티커/글꼴(assets) · 내 설정(user_settings)
-- 지금: 한 사람 = 개인 작업 공간 1개 (구성원은 나 혼자, 역할 owner)
-- 추후: 팀 작업 공간 · 초대 · 프로젝트 공유 · 수정 이력 — 표를 다시 만들지 않고 행과 정책만 더해요

-- ---------- 0. 공통: 고칠 때마다 번호(rev) · 시간 · 고친 사람을 서버가 직접 적어요 ----------
create or replace function public.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.rev := old.rev + 1;           -- 기기가 보낸 번호는 믿지 않아요
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  else
    new.rev := 1;
    new.created_at := now();
    new.created_by := auth.uid();
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

-- ---------- 1. 사람 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  created_at timestamptz not null default now()
);

-- ---------- 2. 작업 공간 · 구성원 (팀 · 권한의 뼈대) ----------
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default '내 작업 공간' check (char_length(name) <= 60),
  kind text not null default 'personal' check (kind in ('personal', 'team')),
  owner_id uuid not null references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro', 'team')), -- 추후 유료 요금제
  created_at timestamptz not null default now()
);
create unique index if not exists workspaces_one_personal on public.workspaces (owner_id) where kind = 'personal';

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index if not exists workspace_members_user on public.workspace_members (user_id);

-- 권한 확인 도우미: 정책(RLS)이 모두 이 둘만 써요 → 나중에 프로젝트 공유를 더해도 여기만 고쳐요
-- 바깥 주소(API)로는 부를 수 없게 private 칸에 둬요 (Security Advisor 권고)
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
create or replace function private.can_read(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = (select auth.uid()));
$$;
create or replace function private.can_write(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = (select auth.uid()) and m.role in ('owner', 'admin', 'editor'));
$$;

-- 가입하면 자동으로: 프로필 + 개인 작업 공간 + 나 = owner
create or replace function public.on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ws uuid;
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.workspaces (owner_id, kind) values (new.id, 'personal') returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, new.id, 'owner');
  return new;
end $$;
drop trigger if exists on_signup on auth.users;
create trigger on_signup after insert on auth.users for each row execute function public.on_signup();

-- ---------- 3. 프로젝트 ----------
-- id는 기기에서 만든 드로어 id 그대로 (같은 백업을 두 사람이 불러와도 공간이 달라서 안 부딪혀요)
create table if not exists public.projects (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  id text not null check (char_length(id) <= 64),
  data jsonb not null,               -- 이름 · 색 · 기간 · 담당자 … (사진 칸은 files로)
  settings jsonb not null default '{}', -- 일정 · 글자 역할 · 정렬 … 프로젝트에 딸린 설정
  files jsonb not null default '{}', -- 대표 사진 · 카드 사진 { 칸: { path, size, sum } }
  rev bigint not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,            -- 지우면 표시만 (다른 기기에 '지웠어요'를 알리고, 추후 휴지통)
  primary key (workspace_id, id)
);

-- ---------- 4. 자료 · 프로젝트 연결 ----------
create table if not exists public.items (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  id text not null check (char_length(id) <= 64),
  data jsonb not null,               -- 메모 · 단계 · 수정 요청 … (사진 · 파일 빼고)
  files jsonb not null default '{}', -- { thumb | image | file: { path, size, sum } } → 저장소(vault)
  rev bigint not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  primary key (workspace_id, id)
);

-- 한 자료가 여러 프로젝트에 (D27)
create table if not exists public.project_items (
  workspace_id uuid not null,
  project_id text not null,
  item_id text not null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, project_id, item_id),
  foreign key (workspace_id, project_id) references public.projects (workspace_id, id) on delete cascade,
  foreign key (workspace_id, item_id) references public.items (workspace_id, id) on delete cascade
);
create index if not exists project_items_item on public.project_items (workspace_id, item_id);

-- ---------- 5. 보드 (프로젝트마다 하나) ----------
create table if not exists public.boards (
  workspace_id uuid not null,
  project_id text not null,
  data jsonb not null,               -- 칸들 · 말풍선 · 배경 (칸 하나하나에 id가 있어서 칸 단위로 합쳐요)
  rev bigint not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  primary key (workspace_id, project_id),
  foreign key (workspace_id, project_id) references public.projects (workspace_id, id) on delete cascade
);

-- ---------- 6. 내 스티커 · 글꼴 ----------
create table if not exists public.assets (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  id text not null check (char_length(id) <= 64),
  data jsonb not null,
  files jsonb not null default '{}',
  rev bigint not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  primary key (workspace_id, id)
);

-- ---------- 7. 내 설정 (사람마다 · 내 사전 · 글자 모양 …) ----------
create table if not exists public.user_settings (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (char_length(key) <= 80),
  value jsonb not null,
  rev bigint not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (user_id, key)
);

-- 다른 기기에서 '이 시간 뒤에 바뀐 것만' 받아 가요 (변경분 동기화)
create index if not exists projects_changed on public.projects (workspace_id, updated_at);
create index if not exists items_changed on public.items (workspace_id, updated_at);
create index if not exists boards_changed on public.boards (workspace_id, updated_at);
create index if not exists assets_changed on public.assets (workspace_id, updated_at);

do $$
declare t text;
begin
  foreach t in array array['projects', 'items', 'boards', 'assets', 'user_settings'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before insert or update on public.%I for each row execute function public.touch_row()', t);
  end loop;
end $$;

-- ---------- 8. 보안 정책 (RLS): 내 작업 공간 것만 보고, 쓰기 역할만 고쳐요 ----------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.items enable row level security;
alter table public.project_items enable row level security;
alter table public.boards enable row level security;
alter table public.assets enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "me" on public.profiles;
create policy "me" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "member reads" on public.workspaces;
create policy "member reads" on public.workspaces for select to authenticated using (private.can_read(id));

drop policy if exists "member reads" on public.workspace_members;
create policy "member reads" on public.workspace_members for select to authenticated using (private.can_read(workspace_id));
-- 초대 · 역할 바꾸기는 추후 (서버 함수로만)

do $$
declare t text;
begin
  foreach t in array array['projects', 'items', 'project_items', 'boards', 'assets'] loop
    execute format('drop policy if exists "read" on public.%I', t);
    execute format('drop policy if exists "add" on public.%I', t);
    execute format('drop policy if exists "change" on public.%I', t);
    execute format('drop policy if exists "remove" on public.%I', t);
    execute format('create policy "read" on public.%I for select to authenticated using (private.can_read(workspace_id))', t);
    execute format('create policy "add" on public.%I for insert to authenticated with check (private.can_write(workspace_id))', t);
    execute format('create policy "change" on public.%I for update to authenticated using (private.can_write(workspace_id)) with check (private.can_write(workspace_id))', t);
    execute format('create policy "remove" on public.%I for delete to authenticated using (private.can_write(workspace_id))', t);
  end loop;
end $$;

drop policy if exists "mine" on public.user_settings;
create policy "mine" on public.user_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- 8-1. 누가 표에 닿을 수 있나: 로그인한 사람(authenticated)만 · 비로그인(anon)은 아무 표도 못 봐요 ----------
-- (프로젝트를 만들 때 'Grant API access to new tables automatically'를 끈 경우에도 동작하게 직접 정해요)
revoke all on public.profiles, public.workspaces, public.workspace_members, public.projects, public.items, public.project_items, public.boards, public.assets, public.user_settings from anon;
grant select, insert, update, delete on public.profiles, public.projects, public.items, public.project_items, public.boards, public.assets, public.user_settings to authenticated;
grant select on public.workspaces, public.workspace_members to authenticated;
revoke execute on function private.can_read(uuid), private.can_write(uuid), public.on_signup(), public.touch_row() from anon, public;
grant execute on function private.can_read(uuid), private.can_write(uuid) to authenticated;
-- 예전 자리(public)에 만들었던 것은 지워요 (정책을 위에서 private로 바꾼 뒤라 안전)
drop function if exists public.can_read(uuid);
drop function if exists public.can_write(uuid);
-- Supabase의 '새 표 RLS 자동 켜기' 함수: 바깥에서 부를 권한만 거둬요 (자동 켜기는 그대로)
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    revoke execute on function public.rls_auto_enable() from anon, authenticated, public;
  end if;
end $$;

-- ---------- 9. 사진 · 파일 저장소: vault/{작업 공간 id}/… (공개 안 함) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('vault', 'vault', false, 52428800) -- 파일 하나 50MB까지 (무료 요금제 한도) [가정]
on conflict (id) do nothing;

drop policy if exists "vault read" on storage.objects;
drop policy if exists "vault add" on storage.objects;
drop policy if exists "vault change" on storage.objects;
drop policy if exists "vault remove" on storage.objects;
create policy "vault read" on storage.objects for select to authenticated
  using (bucket_id = 'vault' and private.can_read(((storage.foldername(name))[1])::uuid));
create policy "vault add" on storage.objects for insert to authenticated
  with check (bucket_id = 'vault' and private.can_write(((storage.foldername(name))[1])::uuid));
create policy "vault change" on storage.objects for update to authenticated
  using (bucket_id = 'vault' and private.can_write(((storage.foldername(name))[1])::uuid));
create policy "vault remove" on storage.objects for delete to authenticated
  using (bucket_id = 'vault' and private.can_write(((storage.foldername(name))[1])::uuid));

-- ---------- 추후 (표만 정해 둠 · 아직 만들지 않아요) ----------
-- 초대:        invites (workspace_id, email, role, token, expires_at, accepted_at)
-- 프로젝트 공유: project_members (workspace_id, project_id, user_id, role) + can_read/can_write에 OR 한 줄
--              share_links (workspace_id, project_id, token, mode 'view', expires_at)  -- D2 링크로 보여 주기
-- 수정 이력:    revisions (workspace_id, table_name, row_id, rev, data, files, by, at) ← touch_row에서 옛 값을 한 줄 복사
-- 실시간 공동 편집: Supabase Realtime으로 위 표의 바뀜을 받아요 (표는 그대로)
