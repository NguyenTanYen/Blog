import { NavLink, Outlet } from 'react-router-dom';

export default function AdminLayout() {
  return (
    <div className="container admin">
      <aside className="admin-nav">
        <h2>Quản trị</h2>
        <NavLink to="/admin" end>
          Bài viết
        </NavLink>
        <NavLink to="/admin/bai-viet/moi">+ Viết bài mới</NavLink>
        <NavLink to="/admin/binh-luan">Bình luận</NavLink>
        <NavLink to="/admin/nguoi-dung">Người dùng</NavLink>
        <NavLink to="/admin/the">Thẻ (Tags)</NavLink>
      </aside>
      <section className="admin-content">
        <Outlet />
      </section>
    </div>
  );
}
