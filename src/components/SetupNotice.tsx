export default function SetupNotice() {
  return (
    <div className="container narrow" style={{ paddingTop: 64 }}>
      <h1>Chưa cấu hình Supabase</h1>
      <p>
        Tạo file <code>.env</code> ở thư mục gốc dự án (copy từ <code>.env.example</code>) và điền{' '}
        <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code>. Sau đó chạy lại{' '}
        <code>npm run dev</code>.
      </p>
      <p>
        Khi deploy trên Vercel, hãy khai báo 2 biến này trong <em>Project Settings → Environment Variables</em>.
      </p>
    </div>
  );
}
