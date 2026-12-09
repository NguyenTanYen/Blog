import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { slugify } from '../../lib/format';
import type { Tag } from '../../types';

type TagRow = Tag & { post_tags: { count: number }[] };
import Spinner from '../../components/Spinner';

/** Tên chỉ có emoji/ký tự đặc biệt sẽ cho slug rỗng => dùng slug ngẫu nhiên để không trùng "" */
function tagSlug(name: string): string {
  return slugify(name) || `the-${Date.now().toString(36)}`;
}

export default function AdminTags() {
  const [tags, setTags] = useState<TagRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    loadTags();
  }, []);

  async function loadTags() {
    const { data, error } = await supabase.from('tags').select('*, post_tags(count)').order('name');
    if (error) setError(error.message);
    else setTags((data ?? []) as TagRow[]);
    setLoading(false);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const name = newTagName.trim();
    if (!name) return;
    setCreating(true);
    setError(null);

    const { error } = await supabase.from('tags').insert({ name, slug: tagSlug(name) });

    setCreating(false);
    if (error) {
      if (error.code === '23505') setError('Thẻ này đã tồn tại.');
      else setError(error.message);
      return;
    }
    setNewTagName('');
    await loadTags();
  }

  async function handleUpdate(id: string) {
    const name = editName.trim();
    if (!name) return;
    const { error } = await supabase.from('tags').update({ name, slug: tagSlug(name) }).eq('id', id);
    if (error) {
      if (error.code === '23505') setError('Thẻ này đã tồn tại.');
      else setError(error.message);
      return;
    }
    setEditingId(null);
    await loadTags();
  }

  async function handleDelete(id: string) {
    if (!confirm('Xoá thẻ này? Các bài viết vẫn giữ nguyên, chỉ bị gỡ thẻ.')) return;
    const { error } = await supabase.from('tags').delete().eq('id', id);
    if (error) setError(error.message);
    else setTags((list) => list.filter((t) => t.id !== id));
  }

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="admin-head">
        <h1>Quản lý thẻ (Tags)</h1>
      </div>

      <form onSubmit={handleCreate} className="form" style={{ marginBottom: 24 }}>
        <div className="row gap" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: 1, marginBottom: 0 }}>
            <span>Tên thẻ mới</span>
            <input
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Ví dụ: Du lịch, Ẩm thực..."
              maxLength={50}
              required
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={creating || !newTagName.trim()}>
            {creating ? 'Đang tạo...' : '+ Tạo thẻ'}
          </button>
        </div>
      </form>

      {error && <p className="error">{error}</p>}

      {tags.length === 0 ? (
        <p className="muted">Chưa có thẻ nào. Tạo thẻ đầu tiên ở trên nhé!</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Tên thẻ</th>
                <th>Slug</th>
                <th>Số bài viết</th>
                <th>Ngày tạo</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {tags.map((tag) => (
                <tr key={tag.id}>
                  <td>
                    {editingId === tag.id ? (
                      <div className="row gap">
                        <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={50} />
                        <button className="link-btn" onClick={() => handleUpdate(tag.id)}>Lưu</button>
                        <button className="link-btn" onClick={() => setEditingId(null)}>Huỷ</button>
                      </div>
                    ) : (
                      <span>{tag.name}</span>
                    )}
                  </td>
                  <td><code>{tag.slug}</code></td>
                  <td>
                    <span className="badge badge-ok">{tag.post_tags[0]?.count ?? 0}</span>
                  </td>
                  <td>{new Date(tag.created_at).toLocaleDateString('vi-VN')}</td>
                  <td className="actions">
                    {editingId === tag.id ? null : (
                      <button className="link-btn" onClick={() => { setEditingId(tag.id); setEditName(tag.name); }}>
                        Sửa
                      </button>
                    )}
                    <button className="link-btn danger" onClick={() => handleDelete(tag.id)}>Xoá</button>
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