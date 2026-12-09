export const SITE = {
  name: import.meta.env.VITE_SITE_NAME || 'Blog Việt',
  tagline: import.meta.env.VITE_SITE_TAGLINE || 'Nơi tôi viết, kể và chia sẻ cuộc sống',
};

export const STORAGE_BUCKET = 'post-images';
export const PAGE_SIZE = 10;
export const COMMENT_MAX_LENGTH = 2000;
