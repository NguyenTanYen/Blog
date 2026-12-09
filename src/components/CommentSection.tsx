import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { timeAgo } from '../lib/format';
import { COMMENT_MAX_LENGTH } from '../config';
import type { PublicComment } from '../types';
import Avatar from './Avatar';

export default function CommentSection({ postId }: { postId: string }) {
  const { session, profile, signInWithGoogle } = useAuth();
  const userId = session?.user.id ?? null;

  const [comments, setComments] = useState<PublicComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);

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

  // Check rate limit before submit
  const checkRateLimit = useCallback(async (uid: string) => {
    const { data, error } = await supabase.rpc('check_comment_rate_limit', { p_user_id: uid });
    if (error) {
      console.warn('Rate limit check failed:', error.message);
      return true; // Allow on error (fail open)
    }
    return data as boolean;
  }, []);

  // Countdown timer for rate limit display
  useEffect(() => {
    if (!rateLimited || rateLimitSeconds <= 0) return;
    const timer = setInterval(() => {
      setRateLimitSeconds((s) => {
        if (s <= 1) {
          setRateLimited(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimited, rateLimitSeconds]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId) return;
    const text = content.trim();
    if (!text) return;

    // Check rate limit client-side for better UX
    const allowed = await checkRateLimit(userId);
    if (!allowed) {
      setRateLimited(true);
      setRateLimitSeconds(30);
      setError('Vui lòng đợi 30 giây trước khi bình luận tiếp.');
      return;
    }

    setSubmitting(true);
    setError(null);
    const { error } = await supabase
      .from('comments')
      .insert({ post_id: postId, user_id: userId, content: text, is_anonymous: anonymous });
    setSubmitting(false);

    if (error) {
      // Check if it's a rate limit error from DB trigger
      if (error.code === 'P0001' && error.message.includes('rate limit')) {
        setRateLimited(true);
        setRateLimitSeconds(30);
        setError('Bạn đang bình luận quá nhanh. Vui lòng đợi 30 giây.');
      } else {
        setError('Không gửi được bình luận: ' + error.message);
      }
      return;
    }
    setContent('');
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
            <button className="btn btn-primary" disabled={submitting || !content.trim() || rateLimited}>
              {rateLimited ? `Vui lòng đợi {rateLimitSeconds}s...` : submitting ? 'Đang gửi...' : 'Gửi bình luận'}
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
