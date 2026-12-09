-- =====================================================================
-- Blog Việt — Migration 002: sửa lỗi của migration 001
-- Chạy SAU 001 trong Supabase Dashboard > SQL Editor. Chạy lại nhiều lần vẫn an toàn.
--
-- Sửa:
--  (1) Xoá bài có ảnh chèn trong nội dung bị lỗi
--      "function substring(text[], unknown) does not exist"
--      => bỏ trigger xoá ảnh trong DB. Supabase không cho xoá file bằng SQL;
--         việc dọn ảnh đã chuyển sang frontend (Storage API) khi admin xoá bài.
--  (2) Rate limit 30 giây chưa được ép ở server (chỉ kiểm tra ở frontend)
--      => thêm trigger BEFORE INSERT, ai gọi API trực tiếp cũng bị chặn.
--  (3) Người dùng tự sửa được bảng comment_rate_limits (lùi thời gian để lách)
--      => bỏ quyền ghi của người dùng; chỉ trigger (security definer) được ghi.
--  (4) check_comment_rate_limit(p_user_id) cho phép dò trạng thái của người khác
--      => thay bằng comment_cooldown_seconds() chỉ đọc của chính mình.
-- =====================================================================

-- (1) Bỏ trigger/hàm xoá ảnh lỗi ---------------------------------------
drop trigger if exists delete_post_storage_files on public.posts;
drop function if exists public.delete_post_storage_files();
drop function if exists public.get_post_image_paths(uuid);

-- (3) Người dùng chỉ được ĐỌC dòng rate limit của mình ------------------
drop policy if exists "rate_limits: self upsert" on public.comment_rate_limits;
drop policy if exists "rate_limits: self update" on public.comment_rate_limits;

-- (4) Hàm cho frontend: còn bao nhiêu giây mới được bình luận tiếp --------
drop function if exists public.check_comment_rate_limit(uuid);

create or replace function public.comment_cooldown_seconds()
returns integer
language sql stable security definer set search_path = public
as $$
  select greatest(
    0,
    ceil(extract(epoch from (r.last_comment_at + interval '30 seconds' - now())))::int
  )
  from public.comment_rate_limits r
  where r.user_id = auth.uid()
  union all
  select 0
  limit 1;
$$;

grant execute on function public.comment_cooldown_seconds() to authenticated;

-- (2) Ép rate limit ở server ------------------------------------------
create or replace function public.enforce_comment_rate_limit()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_last timestamptz;
begin
  if public.is_admin() then
    return new;                       -- admin không bị giới hạn
  end if;

  select last_comment_at into v_last
  from public.comment_rate_limits
  where user_id = new.user_id;

  if v_last is not null and now() - v_last < interval '30 seconds' then
    raise exception using
      errcode = 'P0001',
      message = 'rate limit: vui lòng đợi 30 giây giữa hai bình luận',
      hint    = ceil(extract(epoch from (v_last + interval '30 seconds' - now())))::text;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_comment_rate_limit on public.comments;
create trigger enforce_comment_rate_limit
  before insert on public.comments
  for each row execute function public.enforce_comment_rate_limit();
