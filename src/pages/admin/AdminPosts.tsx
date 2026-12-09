import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { removeImages } from '../../lib/storage';
import { formatDate } from '../../lib/format';
import type { Post, Tag } from '../../types';
import Spinner from '../../components/Spinner';

type Row = Pick<Post, 'id' | 'title' | 'slug' | 'status' | 'published_at' | 'updated_at'> & { tags?: Tag[] };

export default function AdminPosts() {
  const [posts, setPosts] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const { data, error } = await supabase
      .from('posts')
      .select(`
        id, title, slug, status, published_at, updated_at,
        post_tags(tag_id, tags(id, name, slug))
      `)
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else {
      const rows = (data ?? []).map((p: any) => ({
        ...p,
        tags: p.post_tags?.map((pt: any) => pt.tags).filter(Boolean) ?? [],
      })) as Row[];
      setPosts(rows);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleDelete(post: Row) {
    if (!confirm(`Xoá vĩnh viễn bài "${post.title}"? Bình luận và album ảnh của bài cũng bị xoá.`)) return;

    // Dọn file ảnh album trong Storage trước (row sẽ tự xoá theo ON DELETE CASCADE)
    const { data: imgs } = await supabase.from('post_images').select('storage_path').eq('post_id', post.id);
    try {
      await removeImages((imgs ?? []).map((i) => i.storage_path as string));
    } catch (e) {
      console.warn('Không xoá được một số file ảnh:', e);
    }

    const { error } = await supabase.from('posts').delete().eq('id', post.id);
    if (error) setError(error.message);
    else setPosts((list) => list.filter((p) => p.id !== post.id));
  }

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="admin-head">
        <h1>Bài viết</h1>
        <Link to="/admin/bai-viet/moi" className="btn btn-primary">
          + Viết bài mới
        </Link>
      </div>
      {error && <p className="error">{error}</p>}
      {posts.length === 0 ? (
        <p className="muted">Chưa có bài nào. Bắt đầu viết bài đầu tiên nhé!</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Tiêu đề</th>
                <th>Thẻ</th>
                <th>Trạng thái</th>
                <th>Ngày đăng</th>
                <th>Cập nhật</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/admin/bai-viet/${p.id}`}>{p.title}</Link>
                  </td>
                  <td>
                    {p.tags && p.tags.length > 0 ? (
                      <div className="post-tags">
                        {p.tags.map((tag) => (
                          <Link key={tag.id} to={`/?tag=${tag.slug}`} className="post-tag">{tag.name}</Link>
                        ))}
                      </div>
                    ) : (
                      <span className="muted small">—</span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${p.status === 'published' ? 'badge-ok' : 'badge-draft'}`}>
                      {p.status === 'published' ? 'Đã đăng' : 'Nháp'}
                    </span>
                  </td>
                  <td>{formatDate(p.published_at)}</td>
                  <td>{formatDate(p.updated_at)}</td>
                  <td className="actions">
                    <Link to={`/bai-viet/${p.slug}`}>Xem</Link>
                    <Link to={`/admin/bai-viet/${p.id}`}>Sửa</Link>
                    <button className="link-btn danger" onClick={() => handleDelete(p)}>
                      Xoá
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
