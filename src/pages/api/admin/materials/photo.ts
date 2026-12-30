export const prerender = false;

import { getSessionUser } from '@/lib/supabase';
import { uploadToR2 } from '@/lib/r2';

const TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

// Receives a photo already resized in the browser and stores it in R2.
export async function POST({ request, cookies }: { request: Request; cookies: any }) {
  if (!(await getSessionUser(cookies))) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  const file = (await request.formData().catch(() => null))?.get('photo');
  if (!(file instanceof File)) return Response.json({ ok: false, error: 'No photo received.' }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return Response.json({ ok: false, error: 'Use a JPG, PNG or WebP photo.' }, { status: 400 });
  if (file.size > 3 * 1024 * 1024) return Response.json({ ok: false, error: 'The photo is too large.' }, { status: 400 });

  try {
    const url = await uploadToR2(`materials/${crypto.randomUUID()}.${ext}`, Buffer.from(await file.arrayBuffer()), file.type);
    return Response.json({ ok: true, url });
  } catch (err: any) {
    console.error('Material photo upload failed:', err.message);
    return Response.json({ ok: false, error: 'The photo could not be uploaded.' }, { status: 500 });
  }
}
