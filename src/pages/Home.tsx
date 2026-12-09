import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { PAGE_SIZE, SITE } from '../config';
import type { Post, Tag } from '../types';
import PostCard from '../components/PostCard';
import Spinner from '../components/Spinner';

type ListPost = Pick<Post, 'id' | 'title' | 'slug' | 'excerpt' | 'cover_url' | 'published_at'> & { tags?: Tag[] };

export default function Home() {
  const [posts, setPosts] = useState<ListPost[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<ListPost[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [allTags, setAllTags] = useState<Tag[]>([]);

  // Load tags for filter
  useEffect(() => {
    supabase.from('tags').select('*').order('name').then(({ data }) => {
      setAllTags((data ?? []) as Tag[]);
    });
  }, []);

  const loadPage = useCallback(async (pageIndex: number) => {
    setLoading(true);
    const from = pageIndex * PAGE_SIZE;
    const { data, error } = await supabase
      .from('posts')
      .select(`
        id, title, slug, excerpt, cover_url, published_at,
        post_tags(tag_id, tags(id, name, slug))
      `)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) setError(error.message);
    else {
      const rows = (data ?? []).map((p: any) => ({
        ...p,
        tags: p.post_tags?.map((pt: any) => pt.tags).filter(Boolean) ?? [],
      })) as ListPost[];
      setPosts((prev) => (pageIndex === 0 ? rows : [...prev, ...rows]));
      setHasMore(rows.length === PAGE_SIZE);
    }
    setLoading(false);
  }, []);

  const handleSearch = useCallback(async (query: string) => {
    setSearch(query);
    if (!query.trim()) {
      setSearchResults(null);
      setPage(0);
      void loadPage(0);
      return;
    }
    setSearchLoading(true);
    const { data, error } = await supabase
      .from('posts')
      .select(`
        id, title, slug, excerpt, cover_url, published_at,
        post_tags(tag_id, tags(id, name, slug))
      `)
      .eq('status', 'published')
      .textSearch('search_vector', query, { config: 'simple' })
      .order('published_at', { ascending: false })
      .limit(50);

    setSearchLoading(false);
    if (error) {
      setError(error.message);
      setSearchResults([]);
    } else {
      const rows = (data ?? []).map((p: any) => ({
        ...p,
        tags: p.post_tags?.map((pt: any) => pt.tags).filter(Boolean) ?? [],
      })) as ListPost[];
      setSearchResults(rows);
      setHasMore(false);
    }
  }, []);

  useEffect(() => {
    document.title = SITE.name;
    if (!search.trim()) {
      void loadPage(page);
    }
  }, [page, loadPage, search]);

  const currentPosts = search.trim() ? searchResults ?? [] : posts;
  const isSearchMode = search.trim() !== '';

  return (
    <div className="container narrow">
      <section className="hero">
        <h1>{SITE.name}</h1>
        <p className="tagline">{SITE.tagline}</p>
      </section>

      <form className="search-form" onSubmit={(e) => { e.preventDefault(); handleSearch(search); }}>
        <input
          className="search-input input-title"
          type="search"
          placeholder="Tìm kiếm bài viết..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        <button type="submit" className="btn btn-primary" disabled={searchLoading}>
          {searchLoading ? 'Đang tìm...' : 'Tìm'}
        </button>
        {isSearchMode && (
          <button type="button" className="btn btn-ghost" onClick={() => { setSearch(''); handleSearch(''); }}>
            Xoá tìm kiếm
          </button>
        )}
      </form>

      {allTags.length > 0 && (
        <div className="post-tags" style={{ marginBottom: 20 }}>
          {allTags.map((tag) => (
            <Link key={tag.id} to={`/?tag=${tag.slug}`} className="post-tag">{tag.name}</Link>
          ))}
        </div>
      )}

      {error && <p className="error">Không tải được bài viết: {error}</p>}

      {!loading && !searchLoading && currentPosts.length === 0 && !error && (
        <p className="muted center">
          {isSearchMode ? `Không tìm thấy bài viết cho "${search}"` : 'Chưa có bài viết nào được đăng.'}
        </p>
      )}

      <div className="post-list">
        {currentPosts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>

      {(loading || searchLoading) && <Spinner />}

      {!loading && !searchLoading && !isSearchMode && hasMore && posts.length > 0 && (
        <div className="center">
          <button className="btn btn-ghost" onClick={() => setPage((p) => p + 1)}>
            Xem thêm bài cũ hơn
          </button>
        </div>
      )}
    </div>
  );
}
