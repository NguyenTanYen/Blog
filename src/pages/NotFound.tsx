import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container narrow center-block">
      <h1>404</h1>
      <p className="muted">Trang bạn tìm không tồn tại hoặc đã bị gỡ.</p>
      <Link to="/" className="btn btn-ghost">
        Về trang chủ
      </Link>
    </div>
  );
}
