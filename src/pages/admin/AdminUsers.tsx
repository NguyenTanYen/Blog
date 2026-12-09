import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate } from '../../lib/format';
import type { Profile } from '../../types';
import Avatar from '../../components/Avatar';
import Spinner from '../../components/Spinner';

type UserRow = Profile & { comments: { count: number }[] };

export default function AdminUsers() {
  const { profile: me } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, comments(count)')
        .order('created_at', { ascending: false });
      if (error) setError(error.message);
      else setUsers((data ?? []) as UserRow[]);
      setLoading(false);
    })();
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.email, u.display_name, u.full_name].filter(Boolean).some((s) => s!.toLowerCase().includes(q)),
    );
  }, [users, search]);

  async function patch(id: string, changes: Partial<Pick<Profile, 'display_name' | 'is_banned'>>) {
    const { error } = await supabase.from('profiles').update(changes).eq('id', id);
    if (error) {
      setError(error.message);
      return false;
    }
    setUsers((list) => list.map((u) => (u.id === id ? { ...u, ...changes } : u)));
    return true;
  }

  async function toggleBan(u: UserRow) {
    const action = u.is_banned ? 'Mở khoá' : 'Khoá quyền bình luận của';
    if (!confirm(`${action} ${u.display_name ?? u.email}?`)) return;
    await patch(u.id, { is_banned: !u.is_banned });
  }

  async function deleteAllComments(u: UserRow) {
    const count = u.comments[0]?.count ?? 0;
    if (!confirm(`Xoá toàn bộ ${count} bình luận của ${u.display_name ?? u.email}?`)) return;
    const { error } = await supabase.from('comments').delete().eq('user_id', u.id);
    if (error) setError(error.message);
    else setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, comments: [{ count: 0 }] } : x)));
  }

  async function saveName(id: string) {
    const name = editName.trim();
    if (name && (await patch(id, { display_name: name }))) setEditingId(null);
  }

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="admin-head">
        <h1>Người dùng ({users.length})</h1>
      </div>
      <div className="row gap toolbar">
        <input placeholder="Tìm theo email hoặc tên..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {error && <p className="error">{error}</p>}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Người dùng</th>
              <th>Tên hiển thị</th>
              <th>Bình luận</th>
              <th>Tham gia</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map((u) => {
              const isMe = u.id === me?.id;
              return (
                <tr key={u.id}>
                  <td>
                    <div className="row gap">
                      <Avatar src={u.avatar_url} name={u.display_name} size={32} />
                      <div>
                        <div>{u.full_name ?? '—'}</div>
                        <div className="muted small">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {editingId === u.id ? (
                      <div className="row gap">
                        <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={50} />
                        <button className="link-btn" onClick={() => saveName(u.id)}>
                          Lưu
                        </button>
                        <button className="link-btn" onClick={() => setEditingId(null)}>
                          Huỷ
                        </button>
                      </div>
                    ) : (
                      <span>{u.display_name}</span>
                    )}
                  </td>
                  <td>{u.comments[0]?.count ?? 0}</td>
                  <td>{formatDate(u.created_at)}</td>
                  <td>
                    {u.role === 'admin' && <span className="badge badge-ok">Admin</span>}
                    {u.is_banned && <span className="badge badge-draft">Bị khoá</span>}
                  </td>
                  <td className="actions">
                    <button
                      className="link-btn"
                      onClick={() => {
                        setEditingId(u.id);
                        setEditName(u.display_name ?? '');
                      }}
                    >
                      Đổi tên
                    </button>
                    {!isMe && (
                      <button className="link-btn danger" onClick={() => toggleBan(u)}>
                        {u.is_banned ? 'Mở khoá' : 'Khoá'}
                      </button>
                    )}
                    <button className="link-btn danger" onClick={() => deleteAllComments(u)}>
                      Xoá bình luận
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        Ghi chú: "Khoá" chặn người dùng bình luận nhưng vẫn giữ tài khoản. Muốn xoá hẳn tài khoản, vào Supabase
        Dashboard → Authentication → Users (thao tác cần quyền service role, không làm từ trình duyệt để đảm bảo an toàn).
      </p>
    </div>
  );
}
