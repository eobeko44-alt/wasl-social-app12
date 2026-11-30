import { supabase } from '../supabase'; // عدّل المسار حسب اسم ملف عميل Supabase في src

export async function uploadImageToImgBB(
  file: File,
  albumTag = 'wasl-media'
): Promise<string> {
  const apiKey = import.meta.env.VITE_IMGBB_API_KEY;
  if (!apiKey) {
    throw new Error('مفتاح VITE_IMGBB_API_KEY غير مضبوط.');
  }

  const formData = new FormData();
  formData.append('image', file);
  formData.append('name', `${albumTag}-${Date.now()}`);

  const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
    method: 'POST',
    body: formData,
  });

  const result = await response.json();
  if (!response.ok || !result?.success || !result?.data?.url) {
    throw new Error('تعذر رفع الصورة إلى ImgBB.');
  }

  return result.data.url as string;
}

export async function createPostInWasl(params: {
  content: string;
  file?: File | null;
  externalImageUrl?: string;
  kind?: string;
  userId?: string;
}) {
  let finalImageUrl: string | null = params.externalImageUrl?.trim() || null;

  if (params.file) {
    finalImageUrl = await uploadImageToImgBB(params.file, 'wasl-media');
  }

  const payload: Record<string, unknown> = {
    content: params.content.trim(),
    image_url: finalImageUrl,
  };

  if (params.kind) {
    payload.kind = params.kind;
  }

  if (params.userId) {
    payload.user_id = params.userId;
  }

  const { data, error } = await supabase
    .from('posts')
    .insert([payload])
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}
