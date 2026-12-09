import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import Avatar from '../components/Avatar';
import Spinner from '../components/Spinner';

export default function ProfilePage() {
  const { session, profile, loading, refreshProfile, signInWithGoogle } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '');
  }, [profile]);

  if (loading) return <Spinner />;
  if (!session || !profile) {
    return (
      <div className="container narrow center-block">
        <p>Bạn cần đăng nhập để xem hồ sơ.</p>
        <button className="btn btn-primary" onClick={signInWithGoogle}>
          Đăng nhập với Google
        </button>
      </div>
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const name = displayName.trim();
    if (!name || !profile) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ display_name: name }).eq('id', profile.id);
    setSaving(false);
    setMessage(error ? 'Lỗi: ' + error.message : 'Đã lưu.');
    if (!error) await refreshProfile();
  }

  return (
    <div className="container narrow">
      <h1>Hồ sơ của tôi</h1>
      <div className="profile-head">
        <Avatar src={profile.avatar_url} name={profile.display_name} size={64} />
        <div>
          <div>{profile.full_name}</div>
          <div className="muted small">{profile.email}</div>
        </div>
      </div>

      <form onSubmit={handleSave} className="form">
        <label className="field">
          <span>Tên hiển thị công khai</span>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} required />
          <small className="muted">
            Tên này hiện cạnh bình luận của bạn (trừ khi bạn chọn đăng ẩn danh). Email và tên Google không bao giờ
            hiển thị công khai.
          </small>
        </label>
        <button className="btn btn-primary" disabled={saving}>
          {saving ? 'Đang lưu...' : 'Lưu'}
        </button>
        {message && <p className="muted">{message}</p>}
      </form>
    </div>
  );
}
