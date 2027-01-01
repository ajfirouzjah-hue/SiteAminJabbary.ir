/* کمک‌تابع‌های HTTP، خطاها، کوکی، هدرهای امنیتی */

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers)
  });
}

export function html(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }, headers)
  });
}

export function text(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, headers)
  });
}

export async function readJson(request, limit = 64 * 1024) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len && len > limit) throw new HttpError(413, 'حجم درخواست بیش از حد مجاز است.');
  const raw = await request.text();
  if (raw.length > limit) throw new HttpError(413, 'حجم درخواست بیش از حد مجاز است.');
  if (!raw) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'بدنه درخواست JSON معتبر نیست.');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, 'ساختار JSON نامعتبر است.');
  }
  return parsed;
}

export function getCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      try { return decodeURIComponent(part.slice(idx + 1).trim()); } catch { return ''; }
    }
  }
  return '';
}

export function setCookie(name, value, { maxAge = 0, secure = false } = {}) {
  return name + '=' + encodeURIComponent(value) + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + maxAge + (secure ? '; Secure' : '');
}

export function getIp(request) {
  const fwd = request.headers.get('cf-connecting-ip') || '';
  if (fwd) return fwd.trim();
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}

export function isSecure(request, url) {
  return url.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
}

export function sameOrigin(request, url) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === url.host;
  } catch {
    return false;
  }
}

export function securityHeaders(response, { secure = false } = {}) {
  const h = response.headers;
  if (!h.has('Content-Security-Policy')) {
    h.set('Content-Security-Policy', [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "media-src 'self' https:",
      "font-src 'self'",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'"
    ].join('; '));
  }
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Resource-Policy', 'same-origin');
  if (secure) h.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  return response;
}

export function newId(prefix) {
  const arr = new Uint8Array(8);
  crypto.getRandomValues(arr);
  let hex = '';
  for (let i = 0; i < arr.length; i++) hex += arr[i].toString(16).padStart(2, '0');
  return prefix + '_' + hex;
}

export function nowIso() {
  return new Date().toISOString();
}
