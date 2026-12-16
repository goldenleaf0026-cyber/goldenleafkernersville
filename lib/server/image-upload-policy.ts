const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export const IMAGE_UPLOAD_POLICY = {
  allowedMimeTypes: Object.keys(ALLOWED_TYPES),
  maxBytes: 5 * 1024 * 1024,
  maxPixels: 6000 * 6000,
} as const;

export type ValidatedImage = {
  buffer: Buffer;
  contentType: string;
  extension: string;
  sizeBytes: number;
};

export function validateImageUpload(input: {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  buffer: Buffer;
}): { ok: true; value: ValidatedImage } | { ok: false; error: string } {
  const { contentType, sizeBytes, buffer } = input;

  const extension = ALLOWED_TYPES[contentType];
  if (!extension) {
    return { ok: false, error: `Unsupported image type "${contentType}". Allowed: ${Object.keys(ALLOWED_TYPES).join(', ')}` };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'Empty file' };
  }
  if (sizeBytes > IMAGE_UPLOAD_POLICY.maxBytes) {
    return { ok: false, error: `File too large (${sizeBytes} bytes). Max ${IMAGE_UPLOAD_POLICY.maxBytes} bytes` };
  }
  if (buffer.length !== sizeBytes) {
    return { ok: false, error: 'Size mismatch between declared and received bytes' };
  }
  if (!hasValidMagicBytes(buffer, contentType)) {
    return { ok: false, error: 'File content does not match its declared image type' };
  }
  return { ok: true, value: { buffer, contentType, extension, sizeBytes } };
}

export function safeImagePathname(category: 'products' | 'store-gallery', baseName: string, extension: string): string {
  const slug = String(baseName)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (!slug) throw new Error('Filename produces an empty safe slug');
  return `${category}/${slug}.${extension}`;
}

function hasValidMagicBytes(buf: Buffer, contentType: string): boolean {
  if (buf.length < 12) return false;
  switch (contentType) {
    case 'image/jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case 'image/png':
      return buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a;
    case 'image/webp':
      return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
    case 'image/avif':
      return buf.toString('ascii', 4, 8) === 'ftyp' && ['avif', 'avis'].includes(buf.toString('ascii', 8, 12));
    default:
      return false;
  }
}
