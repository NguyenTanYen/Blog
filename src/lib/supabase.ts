import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

// Khi chưa cấu hình, dùng giá trị giả để createClient không throw; main.tsx sẽ hiện hướng dẫn thay vì app.
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key');
