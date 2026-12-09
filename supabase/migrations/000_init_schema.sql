-- =====================================================================
-- Blog Việt — Migration 000: schema gốc (bảng, RLS, trigger, storage)
-- Supabase GitHub integration tự chạy file này khi push lên nhánh main.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. PROFILES: thông tin người dùng (tạo tự động khi đăng nhập Google)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text,
  full_name     text,                      -- tên thật từ Google (chỉ admin + chính chủ thấy)
  avatar_url    text,
  display_name  text,                      -- tên hiển thị công khai, người dùng tự sửa được
  role          text not null default 'user' check (role in ('user', 'admin')),
  is_banned     boolean not null default false,
  created_at    timestamptz not null default now()
);

-- Hàm kiểm tra quyền admin (security definer để tránh đệ quy RLS)
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_banned()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_banned);
$$;

-- Tự tạo profile khi có user mới đăng ký qua Google
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Chặn user thường tự nâng quyền / tự gỡ ban / sửa email.
-- (security invoker: current_user là role của request; khi chạy trong SQL Editor là postgres nên không bị chặn)
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.role      := old.role;
    new.is_banned := old.is_banned;
    new.email     := old.email;
    new.full_name := old.full_name;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

alter table public.profiles enable row level security;

drop policy if exists "profiles: self or admin read" on public.profiles;
create policy "profiles: self or admin read" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles: self or admin update" on public.profiles;
create policy "profiles: self or admin update" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 2. POSTS: bài viết
-- ---------------------------------------------------------------------
create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  slug          text not null unique,
  excerpt       text,
  content       text not null default '',   -- Markdown
  cover_url     text,
  status        text not null default 'draft' check (status in ('draft', 'published')),
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists posts_status_published_idx on public.posts (status, published_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists posts_updated_at on public.posts;
create trigger posts_updated_at before update on public.posts
  for each row execute function public.set_updated_at();

alter table public.posts enable row level security;

drop policy if exists "posts: public read published" on public.posts;
create policy "posts: public read published" on public.posts
  for select using (status = 'published' or public.is_admin());

drop policy if exists "posts: admin write" on public.posts;
create policy "posts: admin write" on public.posts
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 3. POST_IMAGES: album ảnh đi kèm bài viết
-- ---------------------------------------------------------------------
create table if not exists public.post_images (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.posts (id) on delete cascade,
  url           text not null,
  storage_path  text not null,
  caption       text,
  position      int not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists post_images_post_idx on public.post_images (post_id, position);

alter table public.post_images enable row level security;

drop policy if exists "post_images: read with post" on public.post_images;
create policy "post_images: read with post" on public.post_images
  for select using (
    public.is_admin()
    or exists (select 1 from public.posts p where p.id = post_id and p.status = 'published')
  );

drop policy if exists "post_images: admin write" on public.post_images;
create policy "post_images: admin write" on public.post_images
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. COMMENTS: bình luận (bắt buộc đăng nhập, có thể ẩn danh khi hiển thị)
-- ---------------------------------------------------------------------
create table if not exists public.comments (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.posts (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  content       text not null check (char_length(content) between 1 and 2000),
  is_anonymous  boolean not null default false,
  is_hidden     boolean not null default false,   -- admin ẩn bình luận
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists comments_post_idx on public.comments (post_id, created_at);
create index if not exists comments_user_idx on public.comments (user_id);

drop trigger if exists comments_updated_at on public.comments;
create trigger comments_updated_at before update on public.comments
  for each row execute function public.set_updated_at();

alter table public.comments enable row level security;

-- Bảng gốc chứa user_id => KHÔNG cho public đọc trực tiếp (tránh lộ danh tính người ẩn danh).
drop policy if exists "comments: self or admin read" on public.comments;
create policy "comments: self or admin read" on public.comments
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "comments: logged-in insert" on public.comments;
create policy "comments: logged-in insert" on public.comments
  for insert to authenticated with check (
    user_id = auth.uid()
    and is_hidden = false
    and not public.is_banned()
    and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published')
  );

drop policy if exists "comments: admin update" on public.comments;
create policy "comments: admin update" on public.comments
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "comments: self or admin delete" on public.comments;
create policy "comments: self or admin delete" on public.comments
  for delete using (user_id = auth.uid() or public.is_admin());

-- View công khai: chỉ trả về những cột an toàn.
-- Cố ý KHÔNG dùng security_invoker: view chạy với quyền owner để đọc được bảng gốc,
-- nhưng chỉ lộ ra tên hiển thị (hoặc "Ẩn danh"), không lộ user_id/email.
drop view if exists public.public_comments;
create view public.public_comments as
select
  c.id,
  c.post_id,
  c.content,
  c.is_anonymous,
  c.created_at,
  case when c.is_anonymous then 'Ẩn danh' else coalesce(p.display_name, 'Người đọc') end as author_name,
  case when c.is_anonymous then null else p.avatar_url end as author_avatar,
  (c.user_id = auth.uid()) as is_mine
from public.comments c
join public.profiles p on p.id = c.user_id
join public.posts po on po.id = c.post_id
where c.is_hidden = false
  and po.status = 'published';

grant select on public.public_comments to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. STORAGE: bucket chứa ảnh (public read, chỉ admin upload/xoá)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

drop policy if exists "post-images: admin insert" on storage.objects;
create policy "post-images: admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'post-images' and public.is_admin());

drop policy if exists "post-images: admin update" on storage.objects;
create policy "post-images: admin update" on storage.objects
  for update to authenticated using (bucket_id = 'post-images' and public.is_admin());

drop policy if exists "post-images: admin delete" on storage.objects;
create policy "post-images: admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'post-images' and public.is_admin());

-- =====================================================================
-- SAU KHI đăng nhập web bằng Google lần đầu, chạy lệnh sau (đổi email)
-- để cấp quyền admin cho chính bạn:
--
--   update public.profiles set role = 'admin' where email = 'email-cua-ban@gmail.com';
-- =====================================================================
