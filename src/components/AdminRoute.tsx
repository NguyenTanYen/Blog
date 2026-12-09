import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Spinner from './Spinner';

/**
 * Chỉ chặn ở giao diện. Bảo mật thật nằm ở RLS trong database:
 * kể cả khi ai đó vào được trang này, mọi thao tác ghi đều bị Supabase từ chối nếu không phải admin.
 */
export default function AdminRoute({ children }: { children: ReactNode }) {
  const { session, isAdmin, loading, signInWithGoogle } = useAuth();

  if (loading) return <Spinner />;

  if (!session) {
    return (
      <div className="container narrow center-block">
        <h2>Khu vực quản trị</h2>
        <p className="muted">Vui lòng đăng nhập bằng tài khoản quản trị.</p>
        <button className="btn btn-primary" onClick={signInWithGoogle}>
          Đăng nhập với Google
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container narrow center-block">
        <h2>Không có quyền truy cập</h2>
        <p className="muted">Tài khoản của bạn không phải quản trị viên.</p>
      </div>
    );
  }

  return <>{children}</>;
}
