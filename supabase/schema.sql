-- =============================================================================
-- 開心太陽幼稚園 · 可愛家校通告與日程 Supabase 完整 SQL
-- 包含：學校設定、班級、老師白名單、用戶檔案、事項、上傳紀錄、推播訂閱、RLS 及 Private Storage
-- =============================================================================

-- 1. 學校基本設定表（老師可隨時改校名、標語、聯絡資料）
create table if not exists public.school_settings (
  id integer primary key default 1 check (id = 1),
  school_name text not null default '開心太陽幼稚園',
  school_subtitle text default '家校小助手 🌻',
  contact_phone text default '2345 6789',
  school_address text default '',
  updated_at timestamptz default now()
);

insert into public.school_settings (id, school_name) values (1, '開心太陽幼稚園')
on conflict (id) do nothing;

-- 2. 班級表（老師可隨時新增、修改、停用班級）
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,              -- 例如：K1A 太陽班、P2B
  academic_year text not null default '2026-2027',
  is_active boolean not null default true,
  created_at timestamptz default now()
);

insert into public.classes (name)
select v.name from (values ('K1A 太陽班'), ('K2A 彩虹班'), ('K3A 星星班')) as v(name)
where not exists (select 1 from public.classes limit 1);

-- 3. 老師 Email 白名單（喺呢度加咗嘅 Email，登入即自動成為老師）
create table if not exists public.teacher_whitelist (
  email text primary key,
  note text,
  created_at timestamptz default now()
);

-- 【記得改做你自己同老師嘅 Email】
-- insert into public.teacher_whitelist (email, note) values ('teacher@example.com', '班主任');

-- 4. 用戶資料表（家長／老師）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'parent' check (role in ('parent', 'teacher')),
  display_name text,               -- 老師稱呼 或 家長稱呼
  student_name text,               -- 學生姓名（家長用）
  class_id uuid references public.classes(id) on delete set null,
  created_at timestamptz default now()
);

-- 5. 學期事項／通告／活動／行政資訊表
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade, -- NULL 代表「全校適用」
  title text not null,
  description text,
  category text not null check (category in ('notice', 'activity', 'holiday', 'admin')),
  event_date date,                 -- 活動／假期日期
  due_date date,                   -- 通告截止日期
  requires_upload boolean not null default false,
  attachment_path text,            -- 老師附帶嘅通告 PDF/圖片（可選）
  is_pinned boolean not null default false, -- 行政資訊置頂用
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

create index if not exists idx_events_due_date on public.events (due_date asc);
create index if not exists idx_events_event_date on public.events (event_date asc);

-- 6. 家長上傳紀錄表
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  student_name text not null,
  parent_note text,
  file_path text not null,         -- Private Storage 路徑
  file_type text not null check (file_type in ('image', 'pdf')),
  status text not null default 'submitted' check (status in ('submitted', 'verified')),
  submitted_at timestamptz default now()
);

create index if not exists idx_submissions_event_id on public.submissions (event_id);
create index if not exists idx_submissions_parent_id on public.submissions (parent_id);

-- 7. 推播通知訂閱表
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  subscription_json jsonb not null,
  enabled_0600 boolean not null default true,
  enabled_1800 boolean not null default true,
  updated_at timestamptz default now()
);

-- 8. 輔助函數：安全檢查目前用戶係咪老師（避免 RLS 遞迴）
create or replace function public.is_teacher()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher'
  );
$$;

-- 9. 新用戶首次登入自動建立 Profile，並對照老師白名單賦予權限
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
declare
  assigned_role text := 'parent';
begin
  if exists (
    select 1 from public.teacher_whitelist
    where lower(email) = lower(new.email)
  ) then
    assigned_role := 'teacher';
  end if;

  insert into public.profiles (id, email, role)
  values (new.id, new.email, assigned_role)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 10. 啟用 Row Level Security (RLS)
alter table public.school_settings enable row level security;
alter table public.classes enable row level security;
alter table public.teacher_whitelist enable row level security;
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.submissions enable row level security;
alter table public.push_subscriptions enable row level security;

-- RLS 規則
drop policy if exists "所有人可讀學校設定" on public.school_settings;
create policy "所有人可讀學校設定" on public.school_settings for select using (true);
drop policy if exists "老師可改學校設定" on public.school_settings;
create policy "老師可改學校設定" on public.school_settings for all using (public.is_teacher());

drop policy if exists "所有人可讀班級" on public.classes;
create policy "所有人可讀班級" on public.classes for select using (true);
drop policy if exists "老師可管理班級" on public.classes;
create policy "老師可管理班級" on public.classes for all using (public.is_teacher());

drop policy if exists "老師可管理白名單" on public.teacher_whitelist;
create policy "老師可管理白名單" on public.teacher_whitelist for all using (public.is_teacher());

drop policy if exists "用戶可讀自己資料或老師可讀全部" on public.profiles;
create policy "用戶可讀自己資料或老師可讀全部" on public.profiles
  for select using (auth.uid() = id or public.is_teacher());
drop policy if exists "用戶可更新自己資料" on public.profiles;
create policy "用戶可更新自己資料" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "已登入用戶可讀事項" on public.events;
create policy "已登入用戶可讀事項" on public.events
  for select using (auth.role() = 'authenticated');
drop policy if exists "老師可新增編輯刪除事項" on public.events;
create policy "老師可新增編輯刪除事項" on public.events
  for all using (public.is_teacher());

drop policy if exists "家長讀自己提交紀錄，老師讀全部" on public.submissions;
create policy "家長讀自己提交紀錄，老師讀全部" on public.submissions
  for select using (parent_id = auth.uid() or public.is_teacher());
drop policy if exists "家長可新增自己提交紀錄" on public.submissions;
create policy "家長可新增自己提交紀錄" on public.submissions
  for insert with check (parent_id = auth.uid());
drop policy if exists "老師可更新審核狀態" on public.submissions;
create policy "老師可更新審核狀態" on public.submissions
  for update using (public.is_teacher());

drop policy if exists "用戶管理自己通知訂閱" on public.push_subscriptions;
create policy "用戶管理自己通知訂閱" on public.push_subscriptions
  for all using (user_id = auth.uid());

-- 11. Private Storage Bucket: school-files（路徑：submissions/{event_id}/{user_id}_{timestamp}.{ext} 及 attachments/...）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'school-files',
  'school-files',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "家長上載自己回條或老師上載附件" on storage.objects;
create policy "家長上載自己回條或老師上載附件"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'school-files'
    and (
      public.is_teacher()
      or (
        (storage.foldername(name))[1] = 'submissions'
        and storage.filename(name) like (auth.uid()::text || '_%')
      )
    )
  );

drop policy if exists "家長讀自己回條與通告附件，老師讀全部" on storage.objects;
create policy "家長讀自己回條與通告附件，老師讀全部"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'school-files'
    and (
      public.is_teacher()
      or (storage.foldername(name))[1] = 'attachments'
      or (
        (storage.foldername(name))[1] = 'submissions'
        and storage.filename(name) like (auth.uid()::text || '_%')
      )
    )
  );

drop policy if exists "老師可刪除附件" on storage.objects;
create policy "老師可刪除附件"
  on storage.objects for delete to authenticated
  using (bucket_id = 'school-files' and public.is_teacher());
