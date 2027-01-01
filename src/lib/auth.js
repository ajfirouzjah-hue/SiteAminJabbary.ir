/* نشست‌ها، محدودیت نرخ، قفل ورود و کنترل دسترسی */
import { HttpError, getCookie, getIp, sameOrigin } from './http.js';
import { randomHex, sha256Hex, safeEqual } from './password.js';

export const COOKIE_NAME = 'aj_sid';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

/* محدودیت نرخ در D1 — درخواست را می‌شمارد و در صورت عبور از سقف خطای 429 می‌دهد */
export async function rateLimit(db, key, max, windowSec) {
  const now = Date.now();
  const resetAt = now + windowSec * 1000;
  await db.prepare(
    'INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ' +
    'ON CONFLICT(key) DO UPDATE SET ' +
    'count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END, ' +
    'reset_at = CASE WHEN reset_at <= ? THEN ? ELSE reset_at END'
  ).bind(key, resetAt, now, now, resetAt).run();
  const row = await db.prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?').bind(key).first();
  const allowed = !!row && row.count <= max;
  return { allowed, retryAfter: row ? Math.max(1, Math.ceil((row.reset_at - now) / 1000)) : 1 };
}

export async function enforceRateLimit(db, key, max, windowSec, message) {
  const res = await rateLimit(db, key, max, windowSec);
  if (!res.allowed) throw new HttpError(429, message || 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', { retryAfter: res.retryAfter });
}

export function rateKey(request, scope) {
  return scope + ':' + getIp(request);
}

/* ---------- نشست ---------- */
export async function createSession(db, username, displayName) {
  const token = randomHex(32);
  const csrf = randomHex(16);
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(createdAt).run();
  await db.prepare(
    'INSERT INTO sessions (token_hash, username, display_name, csrf, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(tokenHash, username, displayName || username, csrf, createdAt, expiresAt).run();
  return { token, csrf, maxAge: Math.floor(SESSION_TTL_MS / 1000) };
}

export async function getSession(request, env) {
  const token = getCookie(request, COOKIE_NAME);
  if (!token || token.length < 32) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare('SELECT * FROM sessions WHERE token_hash = ?').bind(hash).first();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
    return null;
  }
  row.token_hash = hash;
  return row;
}

export async function destroySession(request, env) {
  const token = getCookie(request, COOKIE_NAME);
  if (!token) return;
  const hash = await sha256Hex(token);
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
}

export async function requireAuth(request, env, { csrf = false, url = null } = {}) {
  const session = await getSession(request, env);
  if (!session) throw new HttpError(401, 'نشست معتبر نیست؛ لطفاً دوباره وارد شوید.');
  if (csrf) {
    if (url && !sameOrigin(request, url)) throw new HttpError(403, 'مبدأ درخواست مجاز نیست.');
    const token = request.headers.get('x-csrf-token') || '';
    if (!token || !safeEqual(token, session.csrf)) {
      throw new HttpError(403, 'توکن امنیتی نامعتبر است؛ صفحه را دوباره بارگذاری کنید.');
    }
  }
  return session;
}

/* ---------- قفل ورود پس از تلاش‌های ناموفق ---------- */
export async function checkLoginLock(db, key) {
  const row = await db.prepare('SELECT count, locked_until FROM login_locks WHERE key = ?').bind(key).first();
  if (row && row.locked_until > Date.now()) {
    const mins = Math.ceil((row.locked_until - Date.now()) / 60000);
    throw new HttpError(429, 'به دلیل تلاش‌های ناموفق، ورود موقتاً قفل شده است. ' + mins + ' دقیقه دیگر تلاش کنید.');
  }
}

export async function recordLoginFailure(db, key, maxAttempts = 5, lockMinutes = 15) {
  const row = await db.prepare('SELECT count, locked_until FROM login_locks WHERE key = ?').bind(key).first();
  let count = (row ? row.count : 0) + 1;
  let lockedUntil = 0;
  if (count >= maxAttempts) {
    count = 0;
    lockedUntil = Date.now() + lockMinutes * 60000;
  }
  await db.prepare(
    'INSERT INTO login_locks (key, count, locked_until) VALUES (?, ?, ?) ' +
    'ON CONFLICT(key) DO UPDATE SET count = ?, locked_until = ?'
  ).bind(key, count, lockedUntil, count, lockedUntil).run();
}

export async function clearLoginFailures(db, key) {
  await db.prepare('DELETE FROM login_locks WHERE key = ?').bind(key).run();
}
