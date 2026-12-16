type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }
  if (existing.count >= limit) {
    return { allowed: false, retryAfter: Math.ceil((existing.resetAt - now) / 1000) };
  }
  existing.count += 1;
  return { allowed: true, retryAfter: 0 };
}

export function clientKey(headers: Headers, scope: string) {
  const forwarded = headers.get('x-forwarded-for') || headers.get('x-real-ip') || 'unknown';
  const ip = forwarded.split(',')[0].trim().slice(0, 64);
  return `${scope}:${ip}`;
}
