import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatDate, readingTime } from '../lib/format';
import { SITE } from '../config';
import type { Post, PostImage, Tag } from '../types';
import Markdown from '../components/Markdown';
import Gallery from '../components/Gallery';
import CommentSection from '../components/CommentSection';
import Spinner from '../components/Spinner';
import NotFound from './NotFound';

type PostWithTags = Post & { tags?: Tag[] };

export default function PostDetail() {
  const { slug } = useParams();
  const { isAdmin } = useAuth();
  const [post, setPost] = useState<PostWithTags | null>(null);
  const [images, setImages] = useState<PostImage[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus('loading');
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          post_tags(tag_id, tags(id, name, slug))
        `)
        .eq('slug', slug)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setError(error.message);
        setStatus('error');
        return;
      }
      if (!data) {
        setStatus('missing');
        return;
      }
      const p = data as any;
      const postWithTags: PostWithTags = {
        ...p,
        tags: p.post_tags?.map((pt: any) => pt.tags).filter(Boolean) ?? [],
      };
      const { data: imgs } = await supabase
        .from('post_images')
        .select('*')
        .eq('post_id', p.id)
        .order('position', { ascending: true });
      if (cancelled) return;
      setPost(postWithTags);
      setImages((imgs ?? []) as PostImage[]);
      setStatus('ready');
      document.title = `${p.title} · ${SITE.name}`;
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (status === 'loading') return <Spinner />;
  if (status === 'missing') return <NotFound />;
  if (status === 'error' || !post) return <p className="error container">Lỗi: {error}</p>;

  return (
    <article className="container narrow post">
      <header className="post-header">
        {post.status === 'draft' && <span className="badge badge-draft">Bản nháp — chỉ admin thấy</span>}
        <h1 className="post-title">{post.title}</h1>
        <p className="meta">
          {formatDate(post.published_at ?? post.created_at)} · {readingTime(post.content)} phút đọc
          {isAdmin && (
            <>
              {' · '}
              <Link to={`/admin/bai-viet/${post.id}`}>Sửa bài</Link>
            </>
          )}
        </p>
      </header>

      {post.tags && post.tags.length > 0 && (
        <div className="post-tags">
          {post.tags.map((tag) => (
            <Link key={tag.id} to={`/?tag=${tag.slug}`} className="post-tag">{tag.name}</Link>
          ))}
        </div>
      )}

      {post.cover_url && <img className="post-cover" src={post.cover_url} alt="" />}

      <Markdown>{post.content}</Markdown>

      <Gallery images={images} />

      <CommentSection postId={post.id} />
    </article>
  );
}
