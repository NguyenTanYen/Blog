export const SITE = {
  name: import.meta.env.VITE_SITE_NAME || 'Blog Viết',
  tagline: import.meta.env.VITE_SITE_TAGLINE || 'Nơi tôi viết về bản thân, cuộc sống và những điều mình nghĩ',
};

export const STORAGE_BUCKET = 'post-images';
export const PAGE_SIZE = 10;
export const COMMENT_MAX_LENGTH = 2000;
