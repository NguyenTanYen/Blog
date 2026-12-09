import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { extractPostImagePaths, removeImages } from '../../lib/storage';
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
    if (!confirm(`Xoá vĩnh viễn bài "${post.title}"? Bình luận và toàn bộ ảnh của bài cũng bị xoá.`)) return;
    setError(null);

    // 1. Gom đường dẫn ảnh TRƯỚC khi xoá: album + ảnh bìa + ảnh chèn trong nội dung
    const [{ data: imgs }, { data: full }] = await Promise.all([
      supabase.from('post_images').select('storage_path').eq('post_id', post.id),
      supabase.from('posts').select('cover_url, content').eq('id', post.id).single(),
    ]);
    const paths = Array.from(
      new Set([
        ...(imgs ?? []).map((i) => i.storage_path as string),
        ...extractPostImagePaths(full?.cover_url ?? null, full?.content ?? ''),
      ]),
    );

    // 2. Xoá bài (bình luận, album, tags tự xoá theo ON DELETE CASCADE)
    const { error } = await supabase.from('posts').delete().eq('id', post.id);
    if (error) {
      setError(error.message);
      return; // xoá bài lỗi thì giữ nguyên ảnh
    }
    setPosts((list) => list.filter((p) => p.id !== post.id));

    // 3. Dọn file trong Storage (lỗi ở bước này không ảnh hưởng việc xoá bài)
    try {
      await removeImages(paths);
    } catch (e) {
      console.warn('Không xoá được một số file ảnh:', e);
    }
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
