#!/usr/bin/env node
/* تست‌های خودکار نسخه ۲ — بک‌اند (Worker + D1 شبیه‌سازی‌شده) */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../src/worker.js';
import { createD1, applyMigrations } from '../scripts/d1-shim.mjs';
import { hashPassword } from '../src/lib/password.js';
import { renderMarkdown } from '../src/lib/markdown.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'http://localhost:8787';

let passed = 0;
let failed = 0;
const failures = [];

function check(cond, name) {
  if (cond) { passed += 1; console.log('  ✓ ' + name); }
  else { failed += 1; failures.push(name); console.error('  ✗ ' + name); }
}

async function group(name, fn) {
  console.log('\n▶ ' + name);
  try { await fn(); }
  catch (err) { failed += 1; failures.push(name + ' (exception)'); console.error('  ✗ استثنا در گروه ' + name + ': ' + (err && err.stack ? err.stack : err)); }
}

const db = createD1(':memory:');
applyMigrations(db, path.join(ROOT, 'migrations'));

const PASSWORD = 'TestPass-1405!';
const env = {
  DB: db,
  ADMIN_USERNAME: 'admin',
  ADMIN_DISPLAY: 'مدیر سایت',
  ADMIN_PASSWORD_HASH: await hashPassword(PASSWORD),
  ASSETS: {
    async fetch(request) {
      const p = new URL(request.url).pathname;
      if (['/project.html', '/article.html', '/service.html'].includes(p)) {
        return new Response('<!DOCTYPE html><html lang="fa"><head><!--PAGE_HEAD--></head><body>shell</body></html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      }
      if (p === '/index.html' || p === '/') return new Response('<html>home</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      return new Response('Not found', { status: 404 });
    }
  }
};

let ipCounter = 1;
function nextIp() { ipCounter += 1; return '10.0.0.' + ipCounter; }

async function api(method, pathname, body, { cookie = '', csrf = '', ip = '10.0.0.1', origin = ORIGIN } = {}) {
  const headers = { 'cf-connecting-ip': ip };
  if (origin) headers['origin'] = origin;
  if (cookie) headers['cookie'] = cookie;
  if (csrf) headers['x-csrf-token'] = csrf;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await handle(new Request(ORIGIN + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  let data = null;
  try { data = await res.clone().json(); } catch { /* غیر JSON */ }
  return { res, data };
}

/* ====================================================================== */
await group('سلامت و هدرهای امنیتی', async () => {
  const { res, data } = await api('GET', '/api/health');
  check(res.status === 200 && data.ok === true, 'GET /api/health پاسخ ۲۰۰ می‌دهد');
  check((res.headers.get('content-security-policy') || '').includes("script-src 'self'"), 'CSP سخت‌گیرانه تنظیم شده است');
  check(res.headers.get('x-frame-options') === 'DENY', 'X-Frame-Options: DENY');
  check(res.headers.get('x-content-type-options') === 'nosniff', 'nosniff فعال است');
  const home = await handle(new Request(ORIGIN + '/'), env);
  check(home.status === 200, 'صفحه اصلی از ASSETS سرو می‌شود');
});

await group('محتوای عمومی (بذر اولیه)', async () => {
  const site = await api('GET', '/api/public/site');
  check(site.data.ok && site.data.data.site.name.includes('امین جباری'), 'تنظیمات سایت برگردانده می‌شود');
  check(Array.isArray(site.data.data.categories) && site.data.data.categories.length === 4, 'دسته‌بندی‌ها موجودند');

  const projects = await api('GET', '/api/public/projects');
  check(projects.data.data.length === 6, '۶ نمونه‌کار منتشرشده برگردانده می‌شود');
  check(projects.data.data[0].tools.length > 0, 'ابزارهای پروژه به آرایه تبدیل شده‌اند');

  const filtered = await api('GET', '/api/public/projects?category=web');
  check(filtered.data.data.length === 3, 'فیلتر دسته نمونه‌کارها کار می‌کند');

  const detail = await api('GET', '/api/public/projects/ancient-calendar');
  check(detail.data.ok && detail.data.data.project.title.includes('گاه‌شمار'), 'جزئیات پروژه با نامک برگردانده می‌شود');
  check(Array.isArray(detail.data.data.related), 'پروژه‌های مرتبط موجودند');
  const missing = await api('GET', '/api/public/projects/does-not-exist');
  check(missing.res.status === 404, 'پروژه ناموجود ۴۰۴ می‌دهد');

  const articles = await api('GET', '/api/public/articles');
  check(articles.data.data.items.length === 2 && articles.data.data.total === 2, 'فهرست مقالات منتشرشده برگردانده می‌شود');
  check(articles.data.data.items[0].content === undefined, 'متن کامل در فهرست مقالات ارسال نمی‌شود');
  const art = await api('GET', '/api/public/articles/tarahi-ui-farsi');
  check(art.data.data.article.contentHtml.includes('<h2>') && !art.data.data.article.contentHtml.includes('<h1>'), 'Markdown مقاله به HTML امن تبدیل شده و عنوان تکراری حذف شده است');
  const art2 = await api('GET', '/api/public/articles/tarahi-ui-farsi');
  check(art2.data.data.article.views >= 2, 'شمارنده بازدید مقاله افزایش می‌یابد');

  const services = await api('GET', '/api/public/services');
  check(services.data.data.length === 6, '۶ خدمت برگردانده می‌شود');
  const srv = await api('GET', '/api/public/services/ui-ux');
  check(srv.data.data.service.descriptionHtml.includes('<h2>'), 'شرح خدمت با HTML امن برگردانده می‌شود');
});

await group('صفحات پویا (متادیتای SEO)', async () => {
  const res = await handle(new Request(ORIGIN + '/articles/tarahi-ui-farsi'), env);
  const body = await res.text();
  check(res.status === 200 && body.includes('<title>') && body.includes('BlogPosting'), 'صفحه مقاله متادیتا و JSON-LD دارد');
  const p = await handle(new Request(ORIGIN + '/portfolio/ancient-calendar'), env);
  const pbody = await p.text();
  check(p.status === 200 && pbody.includes('canonical') && pbody.includes('/portfolio/ancient-calendar'), 'صفحه نمونه‌کار canonical دارد');
  const nf = await handle(new Request(ORIGIN + '/portfolio/nope'), env);
  check(nf.status === 404, 'صفحه پویای ناموجود ۴۰۴ می‌دهد');
  const sm = await handle(new Request(ORIGIN + '/sitemap.xml'), env);
  const smBody = await sm.text();
  check(sm.status === 200 && smBody.includes('/portfolio/ancient-calendar') && smBody.includes('/articles/tarahi-ui-farsi'), 'سایت‌مپ آدرس‌های پویا را دارد');
  const rb = await handle(new Request(ORIGIN + '/robots.txt'), env);
  check((await rb.text()).includes('Disallow: /admin'), 'robots.txt مسیرهای مدیریتی را مسدود می‌کند');
  const rss = await handle(new Request(ORIGIN + '/rss.xml'), env);
  check((await rss.text()).includes('<rss'), 'RSS مقالات تولید می‌شود');
});

await group('فرم تماس', async () => {
  const bad = await api('POST', '/api/public/contact', { name: 'a', contact: 'bad', message: 'کوتاه', consent: false }, { ip: nextIp() });
  check(bad.res.status === 422 && bad.data.errors.name, 'ورودی نامعتبر با ۴۲۲ و خطای فیلد رد می‌شود');
  const ok = await api('POST', '/api/public/contact', {
    name: 'علی محمدی', contact: '09121234567', subject: 'مشاوره سایت', message: 'سلام، برای طراحی یک وب‌سایت فروشگاهی نیاز به مشاوره دارم.', consent: true, visitorId: 'v_test_1'
  }, { ip: nextIp() });
  check(ok.res.status === 201 && ok.data.id, 'پیام معتبر ثبت می‌شود');
  const honeypot = await api('POST', '/api/public/contact', { name: 'ربات', contact: '09120000000', message: 'پیام رباتیک برای تست تله', consent: true, website: 'http://spam.example' }, { ip: nextIp() });
  check(honeypot.res.status === 200 && honeypot.data.id === 'ignored', 'تله ربات بدون ذخیره‌سازی پاسخ موفق می‌دهد');
  const row = await db.prepare("SELECT COUNT(*) AS c FROM messages").first();
  check(row.c === 1, 'فقط پیام واقعی ذخیره شده است');
  const badOrigin = await api('POST', '/api/public/contact', { name: 'کاربر', contact: '09121234567', message: 'پیام با مبدأ نامعتبر برای تست', consent: true }, { ip: nextIp(), origin: 'http://evil.example' });
  check(badOrigin.res.status === 403, 'مبدأ نامعتبر رد می‌شود');
});

await group('عضویت خبرنامه', async () => {
  const ok = await api('POST', '/api/public/members', { name: 'سارا رضایی', email: 'Sara@Example.com', interest: 'web', consent: true, visitorId: 'v_test_1' }, { ip: nextIp() });
  check(ok.res.status === 201, 'عضویت معتبر ثبت می‌شود');
  const dup = await api('POST', '/api/public/members', { name: 'سارا رضایی', email: 'sara@example.com', interest: 'web', consent: true }, { ip: nextIp() });
  check(dup.res.status === 409, 'ایمیل تکراری ۴۰۹ می‌دهد');
  const bad = await api('POST', '/api/public/members', { name: 'تست', email: 'not-an-email', consent: true }, { ip: nextIp() });
  check(bad.res.status === 422, 'ایمیل نامعتبر رد می‌شود');
});

let orderCode = '';
await group('ثبت سفارش', async () => {
  const bad = await api('POST', '/api/public/orders', { name: 'ت', contact: 'bad', service: '', description: 'کوتاه', consent: true }, { ip: nextIp() });
  check(bad.res.status === 422 && bad.data.errors.service, 'سفارش نامعتبر رد می‌شود');
  const ok = await api('POST', '/api/public/orders', {
    name: 'مریم حسینی', contact: 'maryam@example.com', service: 'طراحی وب‌سایت / وب‌اپلیکیشن',
    budget: '۱۵ تا ۴۰ میلیون تومان', timeline: 'عادی (۱ تا ۳ هفته)',
    description: 'برای یک آموزشگاه زبان به سایت معرفی دوره‌ها و فرم ثبت‌نام نیاز داریم.', consent: true, visitorId: 'v_test_2'
  }, { ip: nextIp() });
  orderCode = ok.data.code;
  check(ok.res.status === 201 && /^ORD-\d{4}-\d{4}$/.test(orderCode), 'سفارش با کد یکتا ثبت می‌شود (' + orderCode + ')');
  const lead = await db.prepare("SELECT * FROM leads WHERE source = 'order'").first();
  check(lead && lead.name === 'مریم حسینی' && lead.order_id === ok.data.id, 'سرنخ خودکار با اتصال به سفارش ساخته می‌شود');
});

await group('رهگیری رویدادها', async () => {
  const ok = await api('POST', '/api/public/track', {
    visitorId: 'v_test_1', sessionId: 's_test_1',
    events: [
      { type: 'page_view', page: 'home' },
      { type: 'section_view', section: 'portfolio' },
      { type: 'project_view', projectId: 'ancient-calendar', category: 'web' },
      { type: 'evil_type', x: 1 }
    ]
  }, { ip: nextIp() });
  check(ok.res.status === 200 && ok.data.accepted === 3, 'رویدادهای مجاز ذخیره و نوع نامعتبر حذف می‌شود');
  const bad = await api('POST', '/api/public/track', { visitorId: 'v', events: [{ type: 'page_view' }] }, { ip: nextIp(), origin: 'http://evil.example' });
  check(bad.res.status === 403, 'رهگیری از مبدأ نامعتبر رد می‌شود');
  const cnt = await db.prepare('SELECT COUNT(*) AS c FROM events').first();
  check(cnt.c === 3, 'تعداد رویدادهای ذخیره‌شده درست است');
});

await group('محدودیت نرخ', async () => {
  const ip = '10.9.9.9';
  let last = 0;
  for (let i = 0; i < 8; i++) {
    const r = await api('POST', '/api/public/members', { name: 'تست نرخ', email: 'rate' + i + '@example.com', consent: true }, { ip });
    last = r.res.status;
    if (i === 0) check(r.res.status === 201, 'درخواست اول مجاز است');
  }
  check(last === 429, 'پس از عبور از سقف، پاسخ ۴۲۹ برمی‌گردد');
});

let cookie = '';
let csrf = '';
await group('احراز هویت', async () => {
  const noAuth = await api('GET', '/api/cms/overview');
  check(noAuth.res.status === 401, 'دسترسی بدون نشست ۴۰۱ است');
  const wrong = await api('POST', '/api/auth/login', { username: 'admin', password: 'wrong-password' }, { ip: nextIp() });
  check(wrong.res.status === 401, 'رمز اشتباه ۴۰۱ می‌دهد');
  const ok = await api('POST', '/api/auth/login', { username: 'admin', password: PASSWORD }, { ip: nextIp() });
  check(ok.res.status === 200 && ok.data.csrfToken, 'ورود موفق توکن CSRF برمی‌گرداند');
  const setCookie = ok.res.headers.get('set-cookie') || '';
  check(setCookie.includes('HttpOnly') && setCookie.includes('SameSite=Strict'), 'کوکی نشست HttpOnly و SameSite=Strict است');
  cookie = setCookie.split(';')[0];
  csrf = ok.data.csrfToken;
  const me = await api('GET', '/api/auth/me', undefined, { cookie });
  check(me.res.status === 200 && me.data.user.username === 'admin', 'نشست فعال شناسایی می‌شود');
});

await group('مدیریت محتوا (CMS)', async () => {
  const ov = await api('GET', '/api/cms/overview', undefined, { cookie });
  check(ov.res.status === 200 && ov.data.data.counts.projects === 6, 'نمای کلی محتوا شمارش درست دارد');

  const noCsrf = await api('POST', '/api/cms/projects', { title: 'پروژه تست', slug: 'test-project' }, { cookie });
  check(noCsrf.res.status === 403, 'نوشتن بدون CSRF رد می‌شود');

  const created = await api('POST', '/api/cms/projects', {
    title: 'پروژه آزمایشی هویت بصری', slug: 'test-brand', category: 'graphic', summary: 'خلاصه تست',
    challenge: 'چالش تست', solution: 'راه‌حل تست', tools: ['Figma', 'Illustrator'], year: '۱۴۰۵', role: 'طراح',
    accent: 'linear-gradient(135deg, #111 0%, #222 100%)', icon: 'pen', featured: true, published: true, sort: 10
  }, { cookie, csrf });
  check(created.res.status === 201 && created.data.id, 'پروژه جدید ساخته می‌شود');

  const dup = await api('POST', '/api/cms/projects', { title: 'پروژه دوم', slug: 'test-brand' }, { cookie, csrf });
  check(dup.res.status === 201 && dup.data.slug === 'test-brand-2', 'نامک تکراری به‌صورت خودکار یکتا می‌شود');

  const bad = await api('POST', '/api/cms/projects', { title: 'x', slug: '!!!', image: 'javascript:alert(1)' }, { cookie, csrf });
  check(bad.res.status === 422, 'ورودی نامعتبر CMS رد می‌شود');

  const upd = await api('PUT', '/api/cms/projects/' + created.data.id, { title: 'عنوان ویرایش‌شده', published: false }, { cookie, csrf });
  check(upd.res.status === 200, 'ویرایش پروژه انجام می‌شود');
  const pubList = await api('GET', '/api/public/projects');
  check(!pubList.data.data.some((p) => p.slug === 'test-brand'), 'پروژه غیرمنتشرشده در سایت عمومی دیده نمی‌شود');

  const del = await api('DELETE', '/api/cms/projects/' + created.data.id, undefined, { cookie, csrf });
  check(del.res.status === 200, 'حذف پروژه انجام می‌شود');

  // مقاله
  const art = await api('POST', '/api/cms/articles', {
    title: 'مقاله آزمایشی', slug: 'test-article', excerpt: 'خلاصه', content: '# عنوان\n\nمتن **آزمایشی** برای مقاله.', category: 'web', tags: ['تست'], status: 'published'
  }, { cookie, csrf });
  check(art.res.status === 201, 'مقاله جدید ساخته می‌شود');
  const pubArt = await api('GET', '/api/public/articles/test-article');
  check(pubArt.res.status === 200 && pubArt.data.data.article.contentHtml.includes('<strong>آزمایشی</strong>'), 'مقاله منتشرشده در API عمومی دیده می‌شود');
  const draft = await api('POST', '/api/cms/articles', { title: 'پیش‌نویس', slug: 'draft-one', content: 'متن پیش‌نویس کامل برای تست', status: 'draft' }, { cookie, csrf });
  const pubDraft = await api('GET', '/api/public/articles/draft-one');
  check(draft.res.status === 201 && pubDraft.res.status === 404, 'مقاله پیش‌نویس در سایت عمومی نمایش داده نمی‌شود');

  // خدمت
  const srv = await api('POST', '/api/cms/services', { title: 'خدمت آزمایشی', slug: 'test-service', icon: 'sparkles', summary: 'خلاصه', description: '## شرح\n\nمتن خدمت آزمایشی', features: ['مورد اول', 'مورد دوم'], priceFrom: 1000000, duration: '۱ هفته', published: true }, { cookie, csrf });
  check(srv.res.status === 201, 'خدمت جدید ساخته می‌شود');

  // تنظیمات
  const set = await api('PUT', '/api/cms/settings', { key: 'hero', value: { titleBefore: 'تست', highlight: 'عنوان', titleAfter: 'جدید', description: 'توضیح', stats: [] } }, { cookie, csrf });
  check(set.res.status === 200, 'تنظیمات سایت ذخیره می‌شود');
  const site = await api('GET', '/api/public/site');
  check(site.data.data.hero.titleBefore === 'تست', 'تغییر تنظیمات در API عمومی بازتاب دارد');
  const badKey = await api('PUT', '/api/cms/settings', { key: 'secret_key', value: {} }, { cookie, csrf });
  check(badKey.res.status === 422, 'کلید تنظیمات نامعتبر رد می‌شود');
});

await group('سرنخ‌ها و فروش (CRM)', async () => {
  const state = await api('GET', '/api/crm/state', undefined, { cookie });
  check(state.res.status === 200 && state.data.data.orders.length === 1 && state.data.data.leads.length === 1, 'وضعیت CRM شامل سفارش و سرنخ است');
  check(state.data.data.events.length === 3, 'رویدادهای رهگیری در CRM برگردانده می‌شوند');

  const lead = await api('POST', '/api/crm/leads', { name: 'لید آزمایشی', contact: '09120000000', service: 'طراحی گرافیک', source: 'referral', value: 5000000, note: 'یادداشت' }, { cookie, csrf });
  check(lead.res.status === 201, 'لید دستی ساخته می‌شود');
  const updLead = await api('PUT', '/api/crm/leads/' + lead.data.id, { status: 'qualified', value: 7000000 }, { cookie, csrf });
  check(updLead.res.status === 200, 'لید ویرایش می‌شود');

  const sale = await api('POST', '/api/crm/sales', { customer: 'مشتری آزمایشی', service: 'طراحی گرافیک', amount: 7000000, status: 'paid', method: 'کارت به کارت', leadId: lead.data.id }, { cookie, csrf });
  check(sale.res.status === 201, 'فروش جدید ثبت می‌شود');
  const badSale = await api('POST', '/api/crm/sales', { customer: '', amount: 0 }, { cookie, csrf });
  check(badSale.res.status === 422, 'فروش نامعتبر رد می‌شود');
  const delSale = await api('DELETE', '/api/crm/sales/' + sale.data.id, undefined, { cookie, csrf });
  check(delSale.res.status === 200, 'فروش حذف می‌شود');

  const orderUpd = await api('PUT', '/api/crm/orders/' + state.data.data.orders[0].id, { status: 'quoted', adminNote: 'پیش‌فاکتور ارسال شد' }, { cookie, csrf });
  check(orderUpd.res.status === 200, 'وضعیت سفارش به‌روزرسانی می‌شود');

  const msgUpd = await api('PUT', '/api/crm/messages/' + (await db.prepare('SELECT id FROM messages LIMIT 1').first()).id, { status: 'read' }, { cookie, csrf });
  check(msgUpd.res.status === 200, 'وضعیت پیام تغییر می‌کند');

  const mem = await api('POST', '/api/crm/members', { name: 'عضو دستی', email: 'manual@example.com', interest: 'game', source: 'manual' }, { cookie, csrf });
  check(mem.res.status === 201, 'عضو دستی افزوده می‌شود');
  const dupMem = await api('POST', '/api/crm/members', { name: 'عضو تکراری', email: 'manual@example.com' }, { cookie, csrf });
  check(dupMem.res.status === 409, 'عضو تکراری ۴۰۹ می‌دهد');
});

await group('Markdown امن', async () => {
  const out = renderMarkdown('# سلام\n\n<script>alert(1)</script> و [لینک](javascript:alert(2)) و **بولد**\n\n- مورد ۱\n- مورد ۲');
  check(!out.includes('<script>'), 'تگ script خام حذف/escape می‌شود');
  check(!out.includes('javascript:'), 'لینک javascript: حذف می‌شود');
  check(out.includes('<strong>بولد</strong>') && out.includes('<li>مورد ۱</li>'), 'قالب‌بندی Markdown کار می‌کند');
  const img = renderMarkdown('![عکس](https://example.com/a.jpg)');
  check(img.includes('<img src="https://example.com/a.jpg"'), 'تصویر مجاز رندر می‌شود');
});

console.log('\n──────────────────────────────────────────────');
console.log('نتیجه: ' + passed + ' موفق، ' + failed + ' ناموفق');
if (failed) {
  console.error('موارد ناموفق:', failures.join(' | '));
  process.exit(1);
}
