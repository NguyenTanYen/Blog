import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { PAGE_SIZE, SITE } from '../config';
import type { Post, Tag } from '../types';
import PostCard from '../components/PostCard';
import Spinner from '../components/Spinner';

type ListPost = Pick<Post, 'id' | 'title' | 'slug' | 'excerpt' | 'cover_url' | 'published_at'> & { tags?: Tag[] };

const POST_SELECT = 'id, title, slug, excerpt, cover_url, published_at, post_tags(tags(id, name, slug))';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function withTags(rows: any[]): ListPost[] {
  return rows.map(({ post_tags, ...p }) => ({
    ...p,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tags: (post_tags ?? []).map((pt: any) => pt.tags).filter(Boolean),
  }));
}

/**
 * Tìm kiếm (?q=) và lọc thẻ (?tag=) nằm trên URL:
 * - link thẻ ở mọi nơi (/?tag=du-lich) đều hoạt động
 * - có thể chia sẻ / F5 / bấm Back mà không mất bộ lọc
 */
export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = (searchParams.get('q') ?? '').trim();
  const tagSlug = searchParams.get('tag') ?? '';

  const [input, setInput] = useState(q);
  const [posts, setPosts] = useState<ListPost[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0); // bỏ qua kết quả của request cũ nếu người dùng đổi bộ lọc nhanh

  useEffect(() => setInput(q), [q]);

  useEffect(() => {
    document.title = SITE.name;
    supabase
      .from('tags')
      .select('*')
      .order('name')
      .then(({ data }) => setAllTags((data ?? []) as Tag[]));
  }, []);

  const load = useCallback(
    async (pageIndex: number) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);

      let postIds: string[] | null = null;
      if (tagSlug) {
        const { data: tag } = await supabase.from('tags').select('id').eq('slug', tagSlug).maybeSingle();
        const { data: links } = tag
          ? await supabase.from('post_tags').select('post_id').eq('tag_id', tag.id)
          : { data: [] };
        postIds = (links ?? []).map((l) => l.post_id as string);
      }

      let rows: ListPost[] = [];
      let fetchError: string | null = null;
      if (postIds === null || postIds.length > 0) {
        let query = supabase.from('posts').select(POST_SELECT).eq('status', 'published');
        if (postIds) query = query.in('id', postIds);
        // websearch: gõ nhiều từ, "cụm từ", -loại-trừ đều không lỗi cú pháp
        if (q) query = query.textSearch('search_vector', q, { type: 'websearch', config: 'simple' });
        const from = pageIndex * PAGE_SIZE;
        const { data, error } = await query
          .order('published_at', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);
        if (error) fetchError = error.message;
        else rows = withTags(data ?? []);
      }

      if (id !== requestId.current) return;
      if (fetchError) setError(fetchError);
      setPosts((prev) => (pageIndex === 0 ? rows : [...prev, ...rows]));
      setHasMore(rows.length === PAGE_SIZE);
      setPage(pageIndex);
      setLoading(false);
    },
    [q, tagSlug],
  );

  useEffect(() => {
    void load(0);
  }, [load]);

  function updateParams(next: { q?: string; tag?: string }) {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    setSearchParams(params);
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    updateParams({ q: input.trim() });
  }

  const activeTag = allTags.find((t) => t.slug === tagSlug);
  const filtering = Boolean(q || tagSlug);

  return (
    <div className="container narrow">
      <section className="hero">
        <span className="eyebrow">~/nguyen-tan-yen · góc viết của mình</span>
        <h1>{SITE.name}</h1>
        <p className="tagline">{SITE.tagline}</p>
      </section>

      <form className="search-form" onSubmit={handleSearch} role="search">
        <input
          className="search-input"
          type="search"
          placeholder="Tìm kiếm bài viết..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Tìm kiếm bài viết"
        />
        <button type="submit" className="btn btn-primary">
          Tìm
        </button>
      </form>

      {allTags.length > 0 && (
        <nav className="post-tags tag-filter" aria-label="Lọc theo thẻ">
          <Link to={q ? `/?q=${encodeURIComponent(q)}` : '/'} className={`post-tag ${!tagSlug ? 'active' : ''}`}>
            Tất cả
          </Link>
          {allTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              className={`post-tag ${tag.slug === tagSlug ? 'active' : ''}`}
              onClick={() => updateParams({ tag: tag.slug === tagSlug ? '' : tag.slug })}
            >
              {tag.name}
            </button>
          ))}
        </nav>
      )}

      {filtering && !loading && (
        <p className="filter-summary muted">
          {posts.length === 0 ? 'Không tìm thấy bài viết' : `${posts.length}${hasMore ? '+' : ''} bài viết`}
          {q && <> cho “{q}”</>}
          {tagSlug && <> trong thẻ “{activeTag?.name ?? tagSlug}”</>}
          {' · '}
          <Link to="/">Xoá bộ lọc</Link>
        </p>
      )}

      {error && <p className="error">Không tải được bài viết: {error}</p>}

      {!filtering && !loading && posts.length === 0 && !error && (
        <p className="muted center">Chưa có bài viết nào được đăng.</p>
      )}

      <div className="post-list">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>

      {loading && <Spinner />}

      {!loading && hasMore && (
        <div className="center">
          <button className="btn btn-ghost" onClick={() => load(page + 1)}>
            Xem thêm bài cũ hơn
          </button>
        </div>
      )}
    </div>
  );
}
