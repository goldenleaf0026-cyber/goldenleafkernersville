import { z } from 'zod';

export const popupKinds = ['video', 'image'] as const;
export type PopupKind = typeof popupKinds[number];
export const mediaTypes = {
  video: ['video/mp4', 'video/webm'],
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
};
export const mediaLimits = { video: 100 * 1024 * 1024, image: 10 * 1024 * 1024 };
export const originalVideo = '/videos/golden-leaf-black-friday.mp4';

export function validMediaUrl(kind: PopupKind, value: string) {
  if (!value) return true;
  if (kind === 'video' && value === originalVideo) return true;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.search && !u.hash &&
      /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/i.test(u.hostname) &&
      new RegExp(`^/popups/${kind}/[a-zA-Z0-9_-]+\\.${kind === 'video' ? '(mp4|webm)' : '(jpg|jpeg|png|webp|gif)'}$`, 'i').test(u.pathname);
  } catch { return false; }
}

const item = (kind: PopupKind) => z.object({
  enabled: z.boolean(),
  title: z.string().trim().max(100),
  caption: z.string().trim().max(400),
  url: z.string().max(2000).refine(v => validMediaUrl(kind, v), 'Choose an uploaded media file.'),
  autoClose: z.boolean(),
  revision: z.string().max(100),
}).refine(v => !v.enabled || !!v.url, { message: 'Upload media before enabling a popup.' });
export const popupConfigSchema = z.object({ video: item('video'), image: item('image') });
export type PopupConfig = z.infer<typeof popupConfigSchema>;
export type PopupItem = PopupConfig['video'];
export const defaultPopups: PopupConfig = {
  video: {enabled: true, title: 'Golden Leaf video', caption: 'Archived Black Friday campaign. Previous offers are no longer valid.', url: originalVideo, autoClose: true, revision: 'original-v1'},
  image: {enabled: false, title: 'Golden Leaf update', caption: '', url: '', autoClose: false, revision: 'original-v1'},
};
