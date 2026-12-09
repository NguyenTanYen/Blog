import { Link } from 'react-router-dom';
import type { Post, Tag } from '../types';
import { formatDate } from '../lib/format';

type CardPost = Pick<Post, 'title' | 'slug' | 'excerpt' | 'cover_url' | 'published_at'> & { tags?: Tag[] };

export default function PostCard({ post }: { post: CardPost }) {
  return (
    <article className="post-card">
      <Link to={`/bai-viet/${post.slug}`} className="post-card-link">
        {post.cover_url && (
          <div className="post-card-cover">
            <img src={post.cover_url} alt="" loading="lazy" />
          </div>
        )}
        <div className="post-card-body">
          <time className="meta">{formatDate(post.published_at)}</time>
          <h2 className="post-card-title">{post.title}</h2>
          {post.excerpt && <p className="post-card-excerpt">{post.excerpt}</p>}
          {post.tags && post.tags.length > 0 && (
            <div className="post-tags">
              {post.tags.map((tag) => (
                <Link key={tag.id} to={`/?tag=${tag.slug}`} className="post-tag">{tag.name}</Link>
              ))}
            </div>
          )}
          <span className="read-more">Đọc tiếp →</span>
        </div>
      </Link>
    </article>
  );
}
