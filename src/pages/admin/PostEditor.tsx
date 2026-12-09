import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { removeImages, uploadImage } from '../../lib/storage';
import { slugify } from '../../lib/format';
import type { Post, PostImage, PostStatus, Tag } from '../../types';
import Markdown from '../../components/Markdown';
import Spinner from '../../components/Spinner';

interface FormState {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_url: string;
  status: PostStatus;
  tagIds: string[]; // selected tag IDs
}

const EMPTY_FORM: FormState = { title: '', slug: '', excerpt: '', content: '', cover_url: '', status: 'draft', tagIds: [] };

export default function PostEditor({ id }: { id?: string }) {
  const navigate = useNavigate();
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [images, setImages] = useState<PostImage[]>([]);
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(true);

  // Load tags for selection
  useEffect(() => {
    supabase.from('tags').select('*').order('name').then(({ data, error }) => {
      if (!error) setTags((data ?? []) as Tag[]);
      setTagsLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const [{ data: post, error }, { data: imgs }, { data: postTags }] = await Promise.all([
        supabase.from('posts').select('*').eq('id', id).maybeSingle(),
        supabase.from('post_images').select('*').eq('post_id', id).order('position'),
        supabase.from('post_tags').select('tag_id').eq('post_id', id),
      ]);
      if (error || !post) {
        setMessage({ type: 'error', text: error?.message ?? 'Không tìm thấy bài viết.' });
      } else {
        const p = post as Post;
        setForm({
          title: p.title,
          slug: p.slug,
          excerpt: p.excerpt ?? '',
          content: p.content,
          cover_url: p.cover_url ?? '',
          status: p.status,
          tagIds: (postTags ?? []).map((pt: { tag_id: string }) => pt.tag_id),
        });
        setPublishedAt(p.published_at);
        setImages((imgs ?? []) as PostImage[]);
      }
      setLoading(false);
    })();
  }, [id]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === 'title' && !slugTouched) next.slug = slugify(value as string);
      return next;
    });
  }

  async function handleSave(nextStatus?: PostStatus) {
    const status = nextStatus ?? form.status;
    if (!form.title.trim()) {
      setMessage({ type: 'error', text: 'Vui lòng nhập tiêu đề.' });
      return;
    }
    setSaving(true);
    setMessage(null);

    const effectivePublishedAt = status === 'published' && !publishedAt ? new Date().toISOString() : publishedAt;
    const payload = {
      title: form.title.trim(),
      slug: slugify(form.slug) || slugify(form.title) || `bai-viet-${Date.now()}`,
      excerpt: form.excerpt.trim() || null,
      content: form.content,
      cover_url: form.cover_url || null,
      status,
      published_at: effectivePublishedAt,
    };

    const query = id
      ? supabase.from('posts').update(payload).eq('id', id).select('id').single()
      : supabase.from('posts').insert(payload).select('id').single();
    const { data, error } = await query;

    if (error) {
      setSaving(false);
      const text = error.code === '23505' ? 'Đường dẫn (slug) này đã tồn tại, hãy đổi slug khác.' : error.message;
      setMessage({ type: 'error', text });
      return;
    }

    const tagError = await syncTags(id ?? data.id, form.tagIds);
    setSaving(false);

    setForm((f) => ({ ...f, status, slug: payload.slug }));
    setPublishedAt(effectivePublishedAt);
    setMessage(
      tagError
        ? { type: 'error', text: `Đã lưu bài nhưng lỗi khi lưu thẻ: ${tagError}` }
        : { type: 'ok', text: status === 'published' ? 'Đã lưu và đăng bài.' : 'Đã lưu bản nháp.' },
    );
    if (!id && data) navigate(`/admin/bai-viet/${data.id}`, { replace: true });
  }

  /** Đồng bộ bảng post_tags với các thẻ đang chọn: 1 lệnh xoá + 1 lệnh thêm, có báo lỗi. */
  async function syncTags(postId: string, selected: string[]): Promise<string | null> {
    const { data: rows, error: readError } = await supabase.from('post_tags').select('tag_id').eq('post_id', postId);
    if (readError) return readError.message;

    const existing = new Set((rows ?? []).map((r) => r.tag_id as string));
    const wanted = new Set(selected);
    const toRemove = [...existing].filter((t) => !wanted.has(t));
    const toAdd = [...wanted].filter((t) => !existing.has(t));

    if (toRemove.length) {
      const { error } = await supabase.from('post_tags').delete().eq('post_id', postId).in('tag_id', toRemove);
      if (error) return error.message;
    }
    if (toAdd.length) {
      const { error } = await supabase.from('post_tags').insert(toAdd.map((tag_id) => ({ post_id: postId, tag_id })));
      if (error) return error.message;
    }
    return null;
  }

  async function handleCoverUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadImage(file, 'covers');
      update('cover_url', url);
    } catch (err) {
      setMessage({ type: 'error', text: (err as Error).message });
    }
    setUploading(false);
  }

  /** Upload ảnh và chèn cú pháp Markdown vào vị trí con trỏ trong nội dung */
  async function handleInlineImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadImage(file, 'inline');
      const el = contentRef.current;
      const pos = el?.selectionStart ?? form.content.length;
      const snippet = `\n![${file.name.replace(/\.[^.]+$/, '')}](${url})\n`;
      update('content', form.content.slice(0, pos) + snippet + form.content.slice(pos));
    } catch (err) {
      setMessage({ type: 'error', text: (err as Error).message });
    }
    setUploading(false);
  }

  async function handleGalleryUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!id || files.length === 0) return;
    setUploading(true);
    let position = images.reduce((max, img) => Math.max(max, img.position), -1);
    const added: PostImage[] = [];
    for (const file of files) {
      try {
        const { url, path } = await uploadImage(file, `gallery/${id}`);
        position += 1;
        const { data, error } = await supabase
          .from('post_images')
          .insert({ post_id: id, url, storage_path: path, position })
          .select('*')
          .single();
        if (error) throw error;
        added.push(data as PostImage);
      } catch (err) {
        setMessage({ type: 'error', text: `${file.name}: ${(err as Error).message}` });
      }
    }
    setImages((list) => [...list, ...added]);
    setUploading(false);
  }

  async function updateCaption(img: PostImage, caption: string) {
    if ((img.caption ?? '') === caption) return;
    await supabase.from('post_images').update({ caption: caption || null }).eq('id', img.id);
    setImages((list) => list.map((i) => (i.id === img.id ? { ...i, caption } : i)));
  }

  async function removeGalleryImage(img: PostImage) {
    if (!confirm('Xoá ảnh này khỏi album?')) return;
    const { error } = await supabase.from('post_images').delete().eq('id', img.id);
    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    await removeImages([img.storage_path]).catch(() => undefined);
    setImages((list) => list.filter((i) => i.id !== img.id));
  }

  async function moveImage(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const a = images[index];
    const b = images[target];
    await Promise.all([
      supabase.from('post_images').update({ position: b.position }).eq('id', a.id),
      supabase.from('post_images').update({ position: a.position }).eq('id', b.id),
    ]);
    const next = [...images];
    next[index] = { ...b, position: a.position };
    next[target] = { ...a, position: b.position };
    setImages(next);
  }

  if (loading) return <Spinner />;

  return (
    <div className="editor">
      <div className="admin-head">
        <h1>{id ? 'Sửa bài viết' : 'Viết bài mới'}</h1>
        <div className="row gap">
          {id && form.status === 'published' && (
            <Link to={`/bai-viet/${form.slug}`} className="btn btn-ghost" target="_blank">
              Xem bài
            </Link>
          )}
          <button className="btn btn-ghost" disabled={saving} onClick={() => handleSave('draft')}>
            Lưu nháp
          </button>
          <button className="btn btn-primary" disabled={saving} onClick={() => handleSave('published')}>
            {saving ? 'Đang lưu...' : form.status === 'published' ? 'Cập nhật' : 'Đăng bài'}
          </button>
        </div>
      </div>

      {message && <p className={message.type === 'ok' ? 'success' : 'error'}>{message.text}</p>}
      {uploading && <p className="muted">Đang tải ảnh lên...</p>}

      <label className="field">
        <span>Tiêu đề</span>
        <input
          className="input-title"
          value={form.title}
          onChange={(e) => update('title', e.target.value)}
          placeholder="Hôm nay mình muốn kể..."
        />
      </label>

      <label className="field">
        <span>Đường dẫn (slug)</span>
        <div className="row">
          <span className="muted small">/bai-viet/</span>
          <input
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              update('slug', e.target.value);
            }}
          />
        </div>
      </label>

      <label className="field">
        <span>Tóm tắt (hiện ở trang chủ)</span>
        <textarea rows={2} value={form.excerpt} onChange={(e) => update('excerpt', e.target.value)} maxLength={300} />
      </label>

      {/* div thay vì label: label không được lồng label (mỗi chip đã là một label) */}
      <div className="field">
        <span>Thẻ (Tags)</span>
        {tagsLoading ? (
          <p className="muted small">Đang tải thẻ...</p>
        ) : (
          <div className="tag-selector">
            {tags.map((tag) => (
              <label key={tag.id} className="tag-chip">
                <input
                  type="checkbox"
                  checked={form.tagIds.includes(tag.id)}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      tagIds: e.target.checked
                        ? [...f.tagIds, tag.id]
                        : f.tagIds.filter((id) => id !== tag.id),
                    }))
                  }
                />
                {tag.name}
              </label>
            ))}
            {tags.length === 0 && (
              <p className="muted small">
                Chưa có thẻ nào. <Link to="/admin/the">Tạo thẻ tại trang Thẻ (Tags)</Link>.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="field">
        <span>Ảnh bìa</span>
        <div className="row gap">
          {form.cover_url && <img src={form.cover_url} alt="" className="cover-preview" />}
          <label className="btn btn-ghost btn-sm">
            {form.cover_url ? 'Đổi ảnh bìa' : 'Chọn ảnh bìa'}
            <input type="file" accept="image/*" hidden onChange={handleCoverUpload} />
          </label>
          {form.cover_url && (
            <button className="link-btn danger" onClick={() => update('cover_url', '')}>
              Bỏ ảnh bìa
            </button>
          )}
        </div>
      </div>

      <div className="field">
        <div className="tabs">
          <button className={tab === 'write' ? 'active' : ''} onClick={() => setTab('write')}>
            Viết
          </button>
          <button className={tab === 'preview' ? 'active' : ''} onClick={() => setTab('preview')}>
            Xem trước
          </button>
          <label className="btn btn-ghost btn-sm push-right">
            Chèn ảnh vào nội dung
            <input type="file" accept="image/*" hidden onChange={handleInlineImage} />
          </label>
        </div>
        {tab === 'write' ? (
          <textarea
            ref={contentRef}
            className="input-content"
            rows={20}
            value={form.content}
            onChange={(e) => update('content', e.target.value)}
            placeholder={'Viết bằng Markdown:\n# Tiêu đề lớn\n**chữ đậm**, *chữ nghiêng*\n> trích dẫn\n- gạch đầu dòng'}
          />
        ) : (
          <div className="preview-box">
            <Markdown>{form.content || '_Chưa có nội dung_'}</Markdown>
          </div>
        )}
      </div>

      <div className="field">
        <span>Album ảnh ({images.length})</span>
        {!id ? (
          <p className="muted small">Lưu bài (nháp hoặc đăng) trước, sau đó bạn có thể thêm album ảnh.</p>
        ) : (
          <>
            <label className="btn btn-ghost btn-sm">
              + Thêm ảnh (chọn được nhiều ảnh)
              <input type="file" accept="image/*" multiple hidden onChange={handleGalleryUpload} />
            </label>
            <div className="gallery-admin">
              {images.map((img, i) => (
                <div key={img.id} className="gallery-admin-item">
                  <img src={img.url} alt="" />
                  <input
                    placeholder="Chú thích..."
                    defaultValue={img.caption ?? ''}
                    onBlur={(e) => updateCaption(img, e.target.value.trim())}
                  />
                  <div className="row gap small">
                    <button className="link-btn" disabled={i === 0} onClick={() => moveImage(i, -1)}>
                      ←
                    </button>
                    <button className="link-btn" disabled={i === images.length - 1} onClick={() => moveImage(i, 1)}>
                      →
                    </button>
                    <button className="link-btn danger push-right" onClick={() => removeGalleryImage(img)}>
                      Xoá
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
