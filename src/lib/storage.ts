import { supabase } from './supabase';
import { STORAGE_BUCKET } from '../config';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_DIMENSION = 2000;

/**
 * Thu nhỏ ảnh chụp điện thoại (thường 3–8MB) trước khi upload để tiết kiệm dung lượng gói free.
 * GIF/SVG và ảnh đã nhỏ được giữ nguyên.
 */
async function compressImage(file: File): Promise<Blob> {
  if (file.type === 'image/gif' || file.type === 'image/svg+xml' || file.size < 800 * 1024) {
    return file;
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  return blob && blob.size < file.size ? blob : file;
}

export interface UploadedImage {
  url: string;
  path: string;
}

export async function uploadImage(file: File, folder = 'uploads'): Promise<UploadedImage> {
  if (!file.type.startsWith('image/')) throw new Error('Chỉ hỗ trợ file ảnh.');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Ảnh quá lớn (tối đa 15MB).');

  const blob = await compressImage(file);
  const ext = blob === file ? file.name.split('.').pop()?.toLowerCase() || 'jpg' : 'jpg';
  const path = `${folder}/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, {
    cacheControl: '31536000',
    contentType: blob.type || file.type,
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

export async function removeImages(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(paths);
  if (error) throw error;
}
