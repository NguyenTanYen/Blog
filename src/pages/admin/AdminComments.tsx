import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { timeAgo } from '../../lib/format';
import type { AdminComment } from '../../types';
import Avatar from '../../components/Avatar';
import Spinner from '../../components/Spinner';

type Filter = 'all' | 'anonymous' | 'hidden';

export default function AdminComments() {
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  useEffect(() => {
    (async () => {
      // Admin đọc bảng gốc => thấy được danh tính thật kể cả bình luận ẩn danh
      const { data, error } = await supabase
        .from('comments')
        .select(
          'id, content, is_anonymous, is_hidden, created_at, user_id, profiles(display_name, email, avatar_url, full_name), posts(title, slug)',
        )
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) setError(error.message);
      else setComments((data ?? []) as unknown as AdminComment[]);
      setLoading(false);
    })();
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return comments.filter((c) => {
      if (filter === 'anonymous' && !c.is_anonymous) return false;
      if (filter === 'hidden' && !c.is_hidden) return false;
      if (!q) return true;
      return [c.content, c.profiles?.email, c.profiles?.display_name, c.posts?.title]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(q));
    });
  }, [comments, filter, search]);

  async function patch(id: string, changes: Partial<Pick<AdminComment, 'content' | 'is_hidden'>>) {
    const { error } = await supabase.from('comments').update(changes).eq('id', id);
    if (error) {
      setError(error.message);
      return false;
    }
    setComments((list) => list.map((c) => (c.id === id ? { ...c, ...changes } : c)));
    return true;
  }

  async function remove(id: string) {
    if (!confirm('Xoá vĩnh viễn bình luận này?')) return;
    const { error } = await supabase.from('comments').delete().eq('id', id);
    if (error) setError(error.message);
    else setComments((list) => list.filter((c) => c.id !== id));
  }

  async function saveEdit(id: string) {
    const text = editText.trim();
    if (!text) return;
    if (await patch(id, { content: text })) setEditingId(null);
  }

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="admin-head">
        <h1>Bình luận</h1>
      </div>
      <div className="row gap toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          <option value="all">Tất cả ({comments.length})</option>
          <option value="anonymous">Chỉ ẩn danh</option>
          <option value="hidden">Đang bị ẩn</option>
        </select>
        <input placeholder="Tìm theo nội dung, email, tên, bài viết..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {error && <p className="error">{error}</p>}

      <ul className="comment-list admin-comments">
        {visible.map((c) => (
          <li key={c.id} className={`comment ${c.is_hidden ? 'is-hidden' : ''}`}>
            <Avatar src={c.profiles?.avatar_url} name={c.profiles?.display_name} />
            <div className="comment-body">
              <div className="comment-head">
                <strong>{c.profiles?.display_name ?? '—'}</strong>
                <span className="muted small">{c.profiles?.email}</span>
                {c.is_anonymous && <span className="badge badge-anon">Đăng ẩn danh</span>}
                {c.is_hidden && <span className="badge badge-draft">Đã ẩn</span>}
              </div>
              <div className="muted small">
                {timeAgo(c.created_at)} · trong bài{' '}
                {c.posts ? <Link to={`/bai-viet/${c.posts.slug}`}>{c.posts.title}</Link> : '—'}
              </div>

              {editingId === c.id ? (
                <div className="edit-box">
                  <textarea rows={3} value={editText} onChange={(e) => setEditText(e.target.value)} />
                  <div className="row gap">
                    <button className="btn btn-primary btn-sm" onClick={() => saveEdit(c.id)}>
                      Lưu
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>
                      Huỷ
                    </button>
                  </div>
                </div>
              ) : (
                <p className="comment-content">{c.content}</p>
              )}

              <div className="row gap small">
                <button
                  className="link-btn"
                  onClick={() => {
                    setEditingId(c.id);
                    setEditText(c.content);
                  }}
                >
                  Sửa
                </button>
                <button className="link-btn" onClick={() => patch(c.id, { is_hidden: !c.is_hidden })}>
                  {c.is_hidden ? 'Hiện lại' : 'Ẩn'}
                </button>
                <button className="link-btn danger" onClick={() => remove(c.id)}>
                  Xoá
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {visible.length === 0 && <p className="muted">Không có bình luận nào.</p>}
    </div>
  );
}
