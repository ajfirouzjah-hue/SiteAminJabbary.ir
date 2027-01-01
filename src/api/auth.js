/* احراز هویت مدیر — ورود، خروج، بررسی نشست */
import { json, readJson, HttpError, setCookie, isSecure, sameOrigin, getIp } from '../lib/http.js';
import {
  createSession, destroySession, requireAuth, checkLoginLock, recordLoginFailure,
  clearLoginFailures, enforceRateLimit, rateKey, COOKIE_NAME
} from '../lib/auth.js';
import { verifyPassword } from '../lib/password.js';
import { cleanText } from '../lib/validate.js';

export async function login(request, env, url) {
  await enforceRateLimit(env.DB, rateKey(request, 'login'), 15, 900, 'تلاش‌های ورود زیاد بود؛ ۱۵ دقیقه دیگر دوباره امتحان کنید.');
  if (!sameOrigin(request, url)) throw new HttpError(403, 'مبدأ درخواست مجاز نیست.');
  const body = await readJson(request, 4096);
  const username = cleanText(body.username, 40);
  const password = String(body.password == null ? '' : body.password).slice(0, 200);
  if (!username || !password) throw new HttpError(422, 'نام کاربری و رمز عبور را وارد کنید.');

  const lockKey = 'lock:' + getIp(request) + ':' + username.toLowerCase();
  await checkLoginLock(env.DB, lockKey);

  const adminUser = env.ADMIN_USERNAME || 'admin';
  const adminHash = env.ADMIN_PASSWORD_HASH || '';
  const okUser = username === adminUser;
  const okPass = adminHash ? await verifyPassword(password, adminHash) : false;
  if (!okUser || !okPass) {
    await recordLoginFailure(env.DB, lockKey);
    throw new HttpError(401, 'نام کاربری یا رمز عبور اشتباه است.');
  }

  await clearLoginFailures(env.DB, lockKey);
  const displayName = env.ADMIN_DISPLAY || 'مدیر سایت';
  const session = await createSession(env.DB, adminUser, displayName);
  return json({ ok: true, user: { username: adminUser, displayName }, csrfToken: session.csrf }, 200, {
    'Set-Cookie': setCookie(COOKIE_NAME, session.token, { maxAge: session.maxAge, secure: isSecure(request, url) })
  });
}

export async function logout(request, env, url) {
  await destroySession(request, env);
  return json({ ok: true }, 200, {
    'Set-Cookie': setCookie(COOKIE_NAME, '', { maxAge: 0, secure: isSecure(request, url) })
  });
}

export async function me(request, env) {
  const session = await requireAuth(request, env);
  return json({
    ok: true,
    user: { username: session.username, displayName: session.display_name },
    csrfToken: session.csrf
  });
}
