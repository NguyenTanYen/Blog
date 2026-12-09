import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { timeAgo } from '../lib/format';
import { COMMENT_MAX_LENGTH } from '../config';
import type { PublicComment } from '../types';
import Avatar from './Avatar';

export default function CommentSection({ postId }: { postId: string }) {
  const { session, profile, isAdmin, signInWithGoogle } = useAuth();
  const userId = session?.user.id ?? null;

  const [comments, setComments] = useState<PublicComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Số giây còn phải đợi trước khi được bình luận tiếp (server mới là nơi quyết định)
  const [cooldown, setCooldown] = useState(0);

  const load = useCallback(async () => {
    // Đọc từ view public_comments: không bao giờ chứa user_id/email.
    const { data, error } = await supabase
      .from('public_comments')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    if (error) setError(error.message);
    else setComments((data ?? []) as PublicComment[]);
    setLoading(false);
  }, [postId]);

  // tải lại khi đăng nhập/đăng xuất để cập nhật cờ is_mine
  useEffect(() => {
    void load();
  }, [load, userId]);

  // Khi vào trang (hoặc F5) hỏi server còn phải đợi bao lâu, để đếm ngược không bị reset
  useEffect(() => {
    if (!userId) {
      setCooldown(0);
      return;
    }
    supabase.rpc('comment_cooldown_seconds').then(({ data, error }) => {
      if (!error && typeof data === 'number') setCooldown(data);
    });
  }, [userId]);

  // Đếm ngược mỗi giây
  const counting = cooldown > 0;
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId || cooldown > 0) return;
    const text = content.trim();
    if (!text) return;

    setSubmitting(true);
    setError(null);
    const { error } = await supabase
      .from('comments')
      .insert({ post_id: postId, user_id: userId, content: text, is_anonymous: anonymous });
    setSubmitting(false);

    if (error) {
      // Lỗi rate limit do trigger enforce_comment_rate_limit (migration 002) trả về; hint = số giây còn lại
      if (error.code === 'P0001' && error.message.includes('rate limit')) {
        setCooldown(Number(error.hint) || 30);
        setError('Bạn đang bình luận quá nhanh, vui lòng đợi một chút.');
      } else {
        setError('Không gửi được bình luận: ' + error.message);
      }
      return;
    }
    setContent('');
    if (!isAdmin) setCooldown(30);
    await load();
  }

  async function handleDelete(id: string) {
    if (!confirm('Xoá bình luận này?')) return;
    const { error } = await supabase.from('comments').delete().eq('id', id);
    if (error) setError(error.message);
    else setComments((list) => list.filter((c) => c.id !== id));
  }

  return (
    <section className="comments">
      <h3>Bình luận ({comments.length})</h3>

      {!session ? (
        <div className="comment-login">
          <p>Đăng nhập bằng Google để bình luận. Bạn có thể chọn ẩn tên khi đăng.</p>
          <button className="btn btn-primary" onClick={signInWithGoogle}>
            Đăng nhập với Google
          </button>
        </div>
      ) : profile?.is_banned ? (
        <p className="notice">Tài khoản của bạn đã bị tạm khoá quyền bình luận.</p>
      ) : (
        <form className="comment-form" onSubmit={handleSubmit}>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Chia sẻ suy nghĩ của bạn..."
            maxLength={COMMENT_MAX_LENGTH}
            rows={4}
            required
          />
          <div className="comment-form-footer">
            <label className="checkbox">
              <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
              <span>
                Đăng ẩn danh
                <small className="muted"> — người đọc khác sẽ không thấy tên bạn</small>
              </span>
            </label>
            <span className="muted small">
              {content.length}/{COMMENT_MAX_LENGTH}
            </span>
            <button className="btn btn-primary" disabled={submitting || !content.trim() || cooldown > 0}>
              {cooldown > 0 ? `Đợi ${cooldown}s...` : submitting ? 'Đang gửi...' : 'Gửi bình luận'}
            </button>
          </div>
          <p className="muted small">
            Đang bình luận với tư cách <strong>{anonymous ? 'Ẩn danh' : profile?.display_name}</strong>.
          </p>
        </form>
      )}

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p className="muted">Đang tải bình luận...</p>
      ) : comments.length === 0 ? (
        <p className="muted">Chưa có bình luận nào. Hãy là người đầu tiên!</p>
      ) : (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <Avatar src={c.author_avatar} name={c.is_anonymous ? '?' : c.author_name} />
              <div className="comment-body">
                <div className="comment-head">
                  <strong className={c.is_anonymous ? 'anon' : ''}>{c.author_name}</strong>
                  <span className="muted small">{timeAgo(c.created_at)}</span>
                  {c.is_mine && (
                    <button className="link-btn danger small" onClick={() => handleDelete(c.id)}>
                      Xoá
                    </button>
                  )}
                </div>
                <p className="comment-content">{c.content}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
