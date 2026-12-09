import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SITE } from '../config';
import Avatar from './Avatar';
import { useState } from 'react';

type Theme = 'light' | 'dark';

export default function Layout() {
  const { session, profile, isAdmin, signInWithGoogle, signOut } = useAuth();
  // Script trong index.html đã gắn data-theme trước khi React chạy => chỉ việc đọc lại
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
  );

  const toggleTheme = () => {
    const next: Theme = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('theme', next);
    } catch {
      // chế độ ẩn danh / bị chặn storage: vẫn đổi theme, chỉ không nhớ lựa chọn
    }
  };

  return (
    <div className="page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            <span className="brand-dot" aria-hidden />
            {SITE.name}
          </Link>
          <nav className="nav">
            <NavLink to="/" end>
              Bài viết
            </NavLink>
            {isAdmin && <NavLink to="/admin">Quản trị</NavLink>}
            {session ? (
              <div className="user-chip">
                <Link to="/ho-so" className="user-link" title="Hồ sơ của tôi">
                  <Avatar src={profile?.avatar_url} name={profile?.display_name} size={30} />
                  <span className="hide-mobile">{profile?.display_name}</span>
                </Link>
                <button className="btn btn-ghost btn-sm" onClick={signOut}>
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={signInWithGoogle}>
                Đăng nhập
              </button>
            )}
            <button className="theme-toggle" onClick={toggleTheme} aria-label={theme === 'light' ? 'Bật dark mode' : 'Tắt dark mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>
              {theme === 'light' ? '☾' : '☀'}
            </button>
          </nav>
        </div>
      </header>

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          © {new Date().getFullYear()} {SITE.name} · {SITE.tagline}
        </div>
      </footer>
    </div>
  );
}
