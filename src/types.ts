export type PostStatus = 'draft' | 'published';

export interface Tag {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_url: string | null;
  status: PostStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  tags?: Tag[]; // populated via join
}

export interface PostImage {
  id: string;
  post_id: string;
  url: string;
  storage_path: string;
  caption: string | null;
  position: number;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  display_name: string | null;
  role: 'user' | 'admin';
  is_banned: boolean;
  created_at: string;
}

/** Bình luận lấy từ view public_comments — không chứa thông tin định danh. */
export interface PublicComment {
  id: string;
  post_id: string;
  content: string;
  is_anonymous: boolean;
  created_at: string;
  author_name: string;
  author_avatar: string | null;
  is_mine: boolean | null;
}

/** Bình luận đầy đủ, chỉ admin đọc được. */
export interface AdminComment {
  id: string;
  content: string;
  is_anonymous: boolean;
  is_hidden: boolean;
  created_at: string;
  user_id: string;
  profiles: Pick<Profile, 'display_name' | 'email' | 'avatar_url' | 'full_name'> | null;
  posts: Pick<Post, 'title' | 'slug'> | null;
}
