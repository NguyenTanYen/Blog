-- =====================================================================
-- Blog Việt — Migration: Tags, Full-text Search, Rate Limit
-- Chạy file này trong Supabase Dashboard > SQL Editor SAU KHI đã chạy schema.sql gốc
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TAGS cho bài viết
-- ---------------------------------------------------------------------

-- Bảng tags
create table if not exists public.tags (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique,
  slug          text not null unique,
  created_at    timestamptz not null default now()
);

-- Bảng nối posts - tags (many-to-many)
create table if not exists public.post_tags (
  post_id       uuid not null references public.posts (id) on delete cascade,
  tag_id        uuid not null references public.tags (id) on delete cascade,
  primary key (post_id, tag_id)
);

-- RLS cho tags
alter table public.tags enable row level security;

drop policy if exists "tags: public read" on public.tags;
create policy "tags: public read" on public.tags
  for select using (true);

drop policy if exists "tags: admin write" on public.tags;
create policy "tags: admin write" on public.tags
  for all using (public.is_admin()) with check (public.is_admin());

-- RLS cho post_tags
alter table public.post_tags enable row level security;

drop policy if exists "post_tags: read with post" on public.post_tags;
create policy "post_tags: read with post" on public.post_tags
  for select using (
    public.is_admin()
    or exists (select 1 from public.posts p where p.id = post_id and p.status = 'published')
  );

drop policy if exists "post_tags: admin write" on public.post_tags;
create policy "post_tags: admin write" on public.post_tags
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 2. FULL-TEXT SEARCH cho bài viết
-- ---------------------------------------------------------------------

-- Cột tsvector cho tìm kiếm tiếng Việt (dùng simple config vì tiếng Việt không tách từ tốt)
alter table public.posts add column if not exists search_vector tsvector;

-- Trigger cập nhật search_vector tự động
create or replace function public.posts_search_vector_update()
returns trigger
language plpgsql
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('simple', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.excerpt, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.content, '')), 'C');
  return new;
end;
$$;

drop trigger if exists posts_search_vector_update on public.posts;
create trigger posts_search_vector_update
  before insert or update on public.posts
  for each row execute function public.posts_search_vector_update();

-- Index GIN cho tìm kiếm nhanh
create index if not exists posts_search_idx on public.posts using gin (search_vector);

-- Cập nhật search_vector cho dữ liệu hiện có
update public.posts set search_vector =
  setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(excerpt, '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(content, '')), 'C');

-- ---------------------------------------------------------------------
-- 3. RATE LIMIT bình luận (1 bình luận / 30 giây / user)
-- ---------------------------------------------------------------------

create table if not exists public.comment_rate_limits (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  last_comment_at timestamptz not null default now()
);

alter table public.comment_rate_limits enable row level security;

drop policy if exists "rate_limits: self read" on public.comment_rate_limits;
create policy "rate_limits: self read" on public.comment_rate_limits
  for select using (user_id = auth.uid());

drop policy if exists "rate_limits: self upsert" on public.comment_rate_limits;
create policy "rate_limits: self upsert" on public.comment_rate_limits
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "rate_limits: self update" on public.comment_rate_limits;
create policy "rate_limits: self update" on public.comment_rate_limits
  for update using (user_id = auth.uid());

-- Hàm kiểm tra rate limit (trả về true nếu được phép comment)
create or replace function public.check_comment_rate_limit(p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_last timestamptz;
begin
  select last_comment_at into v_last
  from public.comment_rate_limits
  where user_id = p_user_id;

  if v_last is null then
    return true;
  end if;

  -- 30 giây = interval '30 seconds'
  if now() - v_last < interval '30 seconds' then
    return false;
  end if;

  return true;
end;
$$;

-- Trigger cập nhật last_comment_at sau khi insert comment
create or replace function public.update_comment_rate_limit()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.comment_rate_limits (user_id, last_comment_at)
  values (new.user_id, now())
  on conflict (user_id) do update set last_comment_at = now();
  return new;
end;
$$;

drop trigger if exists update_comment_rate_limit on public.comments;
create trigger update_comment_rate_limit
  after insert on public.comments
  for each row execute function public.update_comment_rate_limit();

-- ---------------------------------------------------------------------
-- 4. TỰ ĐỘNG XOÁ ẢNH STORAGE KHI XOÁ BÀI
-- ---------------------------------------------------------------------

-- Hàm lấy tất cả đường dẫn ảnh liên quan đến bài viết
create or replace function public.get_post_image_paths(p_post_id uuid)
returns text[]
language plpgsql security definer set search_path = public
as $$
declare
  v_paths text[];
begin
  -- Ảnh album (post_images.storage_path)
  select array_agg(storage_path) into v_paths
  from public.post_images
  where post_id = p_post_id;

  -- Ảnh bìa (posts.cover_url) - cần parse từ URL để lấy storage path
  -- Lưu ý: cover_url có format https://xxx.supabase.co/storage/v1/object/public/post-images/...
  -- Ta chỉ lấy phần sau /post-images/
  select array_agg(
    substring(cover_url from 'post-images/(.+)$')
  ) into v_paths
  from public.posts
  where id = p_post_id and cover_url is not null;

  -- Ảnh inline trong content (posts.content) - parse markdown ![alt](url)
  -- Đây là best effort, có thể không bắt hết
  select array_agg(
    substring(url from 'post-images/(.+)$')
  ) into v_paths
  from (
    select regexp_matches(content, '!\[.*?\]\((https?://[^)]+post-images[^)]+)\)', 'g') as url
    from public.posts
    where id = p_post_id
  ) sub;

  return coalesce(v_paths, '{}');
end;
$$;

-- Trigger XOÁ file trong Storage trước khi xoá bài
create or replace function public.delete_post_storage_files()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_paths text[];
  v_path text;
begin
  -- Lấy danh sách path cần xoá
  v_paths := public.get_post_image_paths(old.id);

  -- Xoá từng file trong Storage (bỏ qua lỗi nếu file không tồn tại)
  foreach v_path in array v_paths loop
    begin
      perform storage.delete_object('post-images', v_path);
    exception when others then
      -- Log warning nhưng không block việc xoá bài
      raise notice 'Không thể xoá file storage: %', v_path;
    end;
  end loop;

  return old;
end;
$$;

drop trigger if exists delete_post_storage_files on public.posts;
create trigger delete_post_storage_files
  before delete on public.posts
  for each row execute function public.delete_post_storage_files();

-- ---------------------------------------------------------------------
-- 5. CẬP NHẬT SCHEMA.SQL CHO TAGS (để PostEditor dùng)
-- ---------------------------------------------------------------------

-- Thêm cột tags vào posts (dùng để hiển thị nhanh, không thay thế post_tags)
-- Lưu ý: cột này chỉ dùng cho display, dữ liệu chính ở bảng post_tags
-- Không cần trigger sync vì admin quản lý qua post_tags

-- =====================================================================
-- HƯỚNG DẪN CHẠY:
-- 1. Copy toàn bộ file này
-- 2. Vào Supabase Dashboard > SQL Editor > New query
-- 3. Paste và Run
-- 4. Kiểm tra không có lỗi (màu đỏ)
-- =====================================================================