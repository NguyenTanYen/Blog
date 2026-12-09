# Blog Việt

Blog cá nhân để viết, chia sẻ cuộc sống và hình ảnh. Người đọc đăng nhập Google để bình luận và có thể chọn **ẩn danh**. Khi đó người đọc khác không thấy tên, nhưng admin vẫn biết ai viết.

## 🏗️ Kiến trúc

```
Trình duyệt ──► Vercel (React + Vite, trang tĩnh)
                    │  supabase-js (anon key)
                    ▼
              Supabase
              ├─ Auth      : Google OAuth
              ├─ Postgres  : posts, post_images, comments, profiles (+ RLS)
              └─ Storage   : bucket "post-images"
```

| Thành phần | Công nghệ | Chi phí |
|---|---|---|
| Frontend | React 18, TypeScript, Vite, React Router | — |
| Hosting | Vercel (tự deploy khi `git push`) | Free (Hobby) |
| Backend | Supabase (DB + Auth + Storage) | Free tier |
| Mã nguồn | GitHub | Free |

**Bảo mật nằm ở database (Row Level Security), không nằm ở giao diện.** Anon key là khoá công khai, nên ai cũng có thể gọi API trực tiếp, và RLS sẽ chặn mọi thao tác không hợp lệ:

| Ai | Được làm gì |
|---|---|
| Khách | Đọc bài đã đăng, đọc bình luận qua view `public_comments` (không có user_id hay email) |
| Người đọc đã đăng nhập | Thêm các quyền trên: bình luận (công khai hoặc ẩn danh), xoá bình luận của mình, đổi tên hiển thị |
| Người bị khoá | Không bình luận được, và không tự gỡ khoá được |
| Admin | Toàn quyền với bài viết, ảnh, bình luận; xem danh tính thật; khoá người dùng |

## 📁 Cấu trúc thư mục

```
supabase/config.toml       # Cấu hình cho Supabase GitHub integration
supabase/migrations/       # 000 schema gốc, 001 tags/search/rate limit, 002 sửa lỗi... (Supabase tự chạy)
src/
  lib/                     # supabase client, upload ảnh, format/slugify
  contexts/AuthContext.tsx # đăng nhập Google, profile, isAdmin
  components/              # Layout, CommentSection, Gallery (lightbox), Markdown...
  pages/                   # Home, PostDetail, ProfilePage
  pages/admin/             # AdminPosts, PostEditor, AdminComments, AdminUsers, AdminTags
```

## ⚙️ Cài đặt từng bước

### 1. Tạo project Supabase
1. Vào https://supabase.com → **New project** (nên chọn region Singapore cho gần Việt Nam).
2. Ở ô **GitHub** khi tạo project, chọn repo của blog (miễn phí). Từ đó mỗi lần push lên `main`, Supabase tự chạy các file mới trong `supabase/migrations/`.
3. Không cần chạy SQL bằng tay.
4. Vào **Project Settings → API**, copy **Project URL** và **anon / publishable key**.

### 2. Bật đăng nhập Google
1. Vào https://console.cloud.google.com → tạo project → **APIs & Services → OAuth consent screen** (chọn External, điền tên app và email).
2. **Credentials → Create credentials → OAuth client ID** → loại **Web application**.
   - *Authorized redirect URIs*: `https://<project-ref>.supabase.co/auth/v1/callback`
3. Copy **Client ID** và **Client Secret** → trong Supabase: **Authentication → Sign In / Providers → Google** → bật lên và dán vào.

### 3. Chạy ở máy
```bash
npm install
copy .env.example .env
# điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY vào .env
npm run dev               # http://localhost:5173
```
Trong Supabase → **Authentication → URL Configuration** → mục *Redirect URLs*, thêm `http://localhost:5173/**`.

### 4. Cấp quyền admin cho chính bạn
Đăng nhập web bằng Google 1 lần, rồi vào SQL Editor chạy:
```sql
update public.profiles set role = 'admin' where email = 'email-cua-ban@gmail.com';
```
Tải lại trang. Mục **Quản trị** sẽ xuất hiện trên thanh menu.

### 5. Deploy lên Vercel (tự động)
1. Đẩy code lên GitHub:
   ```bash
   git init && git add . && git commit -m "Blog Việt v1"
   git branch -M main
   git remote add origin https://github.com/<username>/blog-viet.git
   git push -u origin main
   ```
2. Vào https://vercel.com → đăng nhập bằng GitHub → **Add New → Project** → chọn repo. Vercel tự nhận Vite.
3. Ở **Environment Variables**, thêm `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` → **Deploy**.
4. Quay lại Supabase → **Authentication → URL Configuration**:
   - *Site URL*: `https://<ten-du-an>.vercel.app`
   - *Redirect URLs*: thêm `https://<ten-du-an>.vercel.app/**`

**Sau khi xong:**
- **Viết bài, đăng ảnh, quản lý bình luận** diễn ra trên trang `/admin` và lưu thẳng vào Supabase, nên **không cần deploy lại**.
- **Sửa code** chỉ cần `git push`, Vercel sẽ tự build và deploy trong khoảng 1 phút.

## ✍️ Viết bài
- Nội dung dùng **Markdown** (`# tiêu đề`, `**đậm**`, `> trích dẫn`, `- danh sách`). Có tab *Xem trước*.
- **Chèn ảnh vào nội dung**: ảnh được upload rồi tự chèn vào vị trí con trỏ.
- **Album ảnh**: chọn nhiều ảnh cùng lúc, thêm chú thích, sắp xếp thứ tự. Người đọc bấm vào ảnh để xem phóng to.
- Ảnh chụp điện thoại được tự thu nhỏ (cạnh dài tối đa 2000px, JPEG 85%) trước khi upload để tiết kiệm dung lượng.

## 🔧 Các tính năng đã hoàn thiện

| Tính năng | Mô tả |
|---|---|
| **Bài viết** | CRUD bài viết (nháp/đăng), slug tự động, tóm tắt, ảnh bìa |
| **Markdown Editor** | Viết + xem trước real-time, chèn ảnh inline, album ảnh |
| **Tags** | Thêm/sửa/xoá thẻ, đếm số bài mỗi thẻ, gán thẻ cho bài viết, lọc bài theo thẻ (`/?tag=...`) |
| **Tìm kiếm** | Full-text search trên tiêu đề, tóm tắt, nội dung; gõ nhiều từ được; kết hợp với lọc thẻ (`/?q=...`) |
| **Bình luận** | Đăng nhập Google, chọn ẩn danh, xoá bình luận của mình |
| **Rate limit** | 1 bình luận / 30 giây / user, ép ở database (trigger), có đếm ngược trên giao diện; admin không bị giới hạn |
| **Quản trị bình luận** | Admin sửa/ẩn/hiện/xoá, lọc ẩn danh, tìm kiếm |
| **Quản trị người dùng** | Khoá/mở khoá, đổi tên hiển thị, xoá tất cả bình luận |
| **Dark mode** | Toggle sáng/tối, mặc định theo hệ điều hành, nhớ lựa chọn, không nháy trắng khi tải trang |
| **Responsive** | Hoạt động tốt trên mobile, tablet, desktop |

## ⚠️ Giới hạn đã biết
- **Xoá hẳn tài khoản người dùng** phải làm trong Supabase Dashboard (Authentication → Users), vì thao tác này cần service role key, không được đặt ở frontend. Trong web có chức năng **Khoá** để thay thế.
- Khi xoá bài, ảnh album + ảnh bìa + ảnh chèn trong nội dung đều được dọn khỏi Storage. Nếu bạn dùng lại **cùng một ảnh** cho hai bài, xoá một bài sẽ làm ảnh ở bài kia bị mất.
- Tìm kiếm phân biệt dấu: gõ "ca phe" sẽ không ra bài có "cà phê".
- Gói free của Supabase có thể **tạm dừng project** nếu lâu không có truy cập, và có giới hạn dung lượng DB/Storage. Hãy kiểm tra trang pricing của Supabase để biết con số hiện tại.
- Nếu chạy công cụ *Security Advisor* của Supabase, nó sẽ cảnh báo view `public_comments` là "security definer view". Đây là **cố ý**: view cần đọc bảng gốc nhưng chỉ trả ra tên hiển thị hoặc chữ "Ẩn danh".

## 📦 Lệnh thường dùng
```bash
npm run dev       # Chạy dev server (localhost:5173)
npm run build     # Build production
npm run preview   # Preview bản build local
```

## 🚀 Cập nhật & deploy bằng 1 cú bấm

Bấm đúp **`deploy_blog.bat`**. File sẽ: cài thư viện → build thử (lỗi thì dừng) → `git add` / `commit` / `push`.

Sau khi push, hai việc **tự động** chạy:
- **Supabase** chạy các file SQL mới trong `supabase/migrations/` (file đã chạy sẽ không chạy lại).
- **Vercel** build và đưa web lên mạng.

**Muốn thay đổi database?** Tạo file mới `supabase/migrations/003_ten_thay_doi.sql` (số lớn hơn file cuối). **Không sửa file cũ đã chạy.**
