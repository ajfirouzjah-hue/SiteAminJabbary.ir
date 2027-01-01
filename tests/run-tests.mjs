#!/usr/bin/env node
/* تست‌های خودکار نسخه ۲ — بک‌اند (Worker + D1 شبیه‌سازی‌شده) */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle } from '../src/worker.js';
import { createD1, applyMigrations } from '../scripts/d1-shim.mjs';
import { hashPassword } from '../src/lib/password.js';
import { renderMarkdown } from '../src/lib/markdown.js';
import { renderBlocks, validateBlocks, blocksToPlain } from '../src/lib/blocks.js';
import { brandCss, DEFAULT_BRAND, validateBrand } from '../src/lib/brand.js';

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
      if (['/project.html', '/article.html', '/service.html', '/product.html', '/page.html'].includes(p)) {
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
  check((res.headers.get('content-security-policy') || '').includes("media-src 'self' https:"), 'CSP پخش ویدئو و صدای https را مجاز می‌کند');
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
  check(art.data.data.article.contentHtml.includes('blk-heading') && !art.data.data.article.contentHtml.includes('<h1'), 'محتوای بلوکی مقاله رندر می‌شود و عنوان تکراری ندارد');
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

await group('هویت برند و brand.css', async () => {
  const cssRes = await handle(new Request(ORIGIN + '/brand.css'), env);
  const css = await cssRes.text();
  check(cssRes.status === 200 && (cssRes.headers.get('content-type') || '').includes('text/css'), 'brand.css با نوع text/css سرو می‌شود');
  check(css.includes('--accent: #10b981') && css.includes("--font-sans: 'Vazirmatn'"), 'brand.css پیش‌فرض رنگ و فونت را دارد');
  check((cssRes.headers.get('content-security-policy') || '').includes('default-src'), 'هدرهای امنیتی روی brand.css اعمال می‌شود');

  const etag = cssRes.headers.get('etag');
  const cached = await handle(new Request(ORIGIN + '/brand.css', { headers: { 'if-none-match': etag } }), env);
  check(cached.status === 304, 'brand.css از ETag و پاسخ ۳۰۴ پشتیبانی می‌کند');

  const custom = Object.assign({}, DEFAULT_BRAND, {
    colors: Object.assign({}, DEFAULT_BRAND.colors, { accent: '#2563eb', accentStrong: '#1d4ed8', accent2: '#f97316', bgDark: '#0b1220' }),
    typography: { fontBody: 'sahel', fontHeading: 'sahel', baseSize: 17, lineHeight: 1.9, headingWeight: 800, headingScale: 1.1, letterSpacing: 0.2 },
    style: { radius: 20, container: 1240 }
  });
  const put = await api('PUT', '/api/cms/settings', { key: 'brand', value: custom }, { cookie, csrf });
  check(put.res.status === 200, 'تنظیمات هویت برند ذخیره می‌شود');
  const css2 = await (await handle(new Request(ORIGIN + '/brand.css'), env)).text();
  check(css2.includes('--accent: #2563eb') && css2.includes("'Sahel'"), 'رنگ و فونت جدید در brand.css اعمال می‌شود');
  check(css2.includes('--fs-base: 17px') && css2.includes('--lh-base: 1.9') && css2.includes('--heading-weight: 800'), 'اندازه فونت، ارتفاع خط و وزن تیتر اعمال می‌شود');
  check(css2.includes('--radius-md: 20px') && css2.includes('--container: 1240px'), 'شعاع گوشه و عرض قالب اعمال می‌شود');
  check(css2.includes('--fs-2xl: calc(2.1rem * 1.1)'), 'مقیاس تیترها اعمال می‌شود');

  const withFont = Object.assign({}, custom, {
    customFonts: [{ id: 'myfont', label: 'فونت سازمانی', url: 'https://example.com/font.woff2', boldUrl: 'https://example.com/font-bold.woff2' }],
    typography: Object.assign({}, custom.typography, { fontHeading: 'custom:myfont' })
  });
  const putFont = await api('PUT', '/api/cms/settings', { key: 'brand', value: withFont }, { cookie, csrf });
  const css3 = await (await handle(new Request(ORIGIN + '/brand.css'), env)).text();
  check(putFont.res.status === 200 && css3.includes("@font-face{font-family:'CF-myfont'") && css3.includes("'CF-myfont'"), 'فونت سفارشی با @font-face و متغیر تیتر اعمال می‌شود');

  const badColor = await api('PUT', '/api/cms/settings', { key: 'brand', value: { colors: { accent: 'red; body{display:none}' } } }, { cookie, csrf });
  check(badColor.res.status === 422, 'رنگ نامعتبر رد می‌شود');
  const badFont = await api('PUT', '/api/cms/settings', { key: 'brand', value: { customFonts: [{ id: 'x1', label: 'x', url: 'javascript:alert(1)' }] } }, { cookie, csrf });
  check(badFont.res.status === 422, 'آدرس فونت نامعتبر رد می‌شود');
  const v = validateBrand({ colors: { accent: '#abc' }, typography: { baseSize: 999 } });
  check(v.ok && v.value.colors.accent === '#aabbcc' && v.value.typography.baseSize === 22, 'رنگ سه‌رقمی گسترش و مقادیر عددی محدود می‌شوند');
  check(brandCss(DEFAULT_BRAND).includes("[data-theme='light']"), 'brand.css تم روشن را هم تولید می‌کند');

  // بازگردانی برند پیش‌فرض برای تست‌های بعدی
  await api('PUT', '/api/cms/settings', { key: 'brand', value: DEFAULT_BRAND }, { cookie, csrf });
});

await group('موتور محتوای بلوکی', async () => {
  const all = [
    { type: 'heading', level: 2, text: 'تیتر آزمایشی' },
    { type: 'paragraph', text: 'متن با **بولد** و [لینک](https://example.com) و `کد`' },
    { type: 'list', ordered: true, items: ['مورد یک', 'مورد دو'] },
    { type: 'image', src: 'https://example.com/a.jpg', alt: 'عکس', caption: 'توضیح عکس' },
    { type: 'table', caption: 'جدول', headers: ['ستون ۱', 'ستون ۲'], rows: [['الف', 'ب'], ['ج', 'د']] },
    { type: 'link', label: 'لینک کارت', href: '/portfolio', description: 'توضیح' },
    { type: 'link', label: 'دکمه', href: 'https://example.com', style: 'button' },
    { type: 'video', src: 'https://example.com/v.mp4', poster: 'https://example.com/p.jpg', caption: 'ویدئو' },
    { type: 'audio', src: 'https://example.com/a.mp3', title: 'موسیقی', caption: 'صدا' },
    { type: 'quote', text: 'نقل قول', cite: 'منبع' },
    { type: 'code', language: 'js', code: 'const a = 1 < 2;' },
    { type: 'divider' },
    { type: 'cta', title: 'عنوان', text: 'متن', buttonLabel: 'بزن', buttonHref: '/order' },
    { type: 'file', href: 'https://example.com/f.pdf', label: 'فایل', description: 'توضیح فایل' }
  ];
  const vb = validateBlocks(all);
  check(vb.ok && vb.value.length === all.length, 'همه انواع بلوک معتبر پذیرفته می‌شوند');
  const html = renderBlocks(vb.value);
  check(html.includes('<h2 class="blk-heading">تیتر آزمایشی</h2>'), 'تیتر با سطح درست رندر می‌شود');
  check(html.includes('<strong>بولد</strong>') && html.includes('<a href="https://example.com" target="_blank" rel="noopener noreferrer">لینک</a>'), 'متن درون‌خطی و لینک امن رندر می‌شود');
  check(html.includes('<ol class="blk-list">') && html.includes('<li>مورد یک</li>'), 'لیست ترتیبی رندر می‌شود');
  check(html.includes('<img src="https://example.com/a.jpg"') && html.includes('<figcaption>توضیح عکس</figcaption>'), 'تصویر با alt و توضیح رندر می‌شود');
  check(html.includes('<table class="blk-table">') && html.includes('<th scope="col">ستون ۱</th>') && html.includes('<td>ب</td>'), 'جدول با سرستون و سلول‌ها رندر می‌شود');
  check(html.includes('class="blk-link-card"') && html.includes('class="btn btn-primary"'), 'لینک کارتی و دکمه‌ای رندر می‌شود');
  check(html.includes('<video controls') && html.includes('poster="https://example.com/p.jpg"'), 'ویدئو با کنترل و پوستر رندر می‌شود');
  check(html.includes('<audio controls') && html.includes('موسیقی'), 'پخش‌کننده صوتی با عنوان رندر می‌شود');
  check(html.includes('<blockquote class="blk-quote">') && html.includes('<cite>منبع</cite>'), 'نقل‌قول رندر می‌شود');
  check(html.includes('<pre class="blk-code">') && html.includes('const a = 1 &lt; 2;'), 'بلوک کد escape می‌شود');
  check(html.includes('<hr class="blk-divider" />'), 'خط جداکننده رندر می‌شود');
  check(html.includes('class="blk-cta"') && html.includes('href="/order"'), 'کادر دعوت به اقدام رندر می‌شود');
  check(html.includes('class="blk-file"') && html.includes('download'), 'بلوک فایل قابل دانلود رندر می‌شود');
  check(blocksToPlain(vb.value).includes('تیتر آزمایشی') && blocksToPlain(vb.value).includes('ستون ۱'), 'متن ساده برای جستجو تولید می‌شود');

  const xss = renderBlocks(validateBlocks([{ type: 'paragraph', text: '<script>alert(1)</script> [بد](javascript:alert(2))' }]).value);
  check(!xss.includes('<script>') && !xss.includes('javascript:'), 'کد مخرب در بلوک متن اجرا نمی‌شود');
  const xssTable = renderBlocks(validateBlocks([{ type: 'table', headers: ['<b>h</b>'], rows: [['<img src=x onerror=alert(1)>']] }]).value);
  check(!xssTable.includes('<img') && xssTable.includes('&lt;img'), 'سلول جدول escape می‌شود');

  check(validateBlocks([{ type: 'image', src: 'javascript:alert(1)' }]).ok === false, 'تصویر با آدرس javascript رد می‌شود');
  check(validateBlocks([{ type: 'video', src: 'data:text/html,<script>' }]).ok === false, 'ویدئوی data: رد می‌شود');
  check(validateBlocks([{ type: 'audio', src: '//evil.example/a.mp3' }]).ok === false, 'آدرس پروتکل‌نسبی صوتی رد می‌شود');
  check(validateBlocks([{ type: 'unknown' }]).ok === false, 'نوع بلوک ناشناخته رد می‌شود');
  check(validateBlocks([{ type: 'heading', text: '' }]).ok === false, 'تیتر خالی رد می‌شود');
  check(validateBlocks([{ type: 'table', headers: [], rows: [] }]).ok === false, 'جدول خالی رد می‌شود');
  const tblNorm = validateBlocks([{ type: 'table', headers: ['a'], rows: [['1', '2']] }]);
  check(tblNorm.ok && tblNorm.value[0].headers.length === 2 && tblNorm.value[0].rows[0][1] === '2', 'ستون‌های جدول ناهماهنگ تکمیل می‌شوند');
});

await group('محصولات (صفحه محصول)', async () => {
  const list = await api('GET', '/api/public/products');
  check(list.res.status === 200 && list.data.data.length === 2, 'فهرست محصولات منتشرشده برگردانده می‌شود');
  check(list.data.data[0].blocks === undefined, 'بلوک‌ها در فهرست ارسال نمی‌شوند');
  const det = await api('GET', '/api/public/products/karyar');
  check(det.res.status === 200 && det.data.data.product.blocksHtml.includes('blk-cta'), 'صفحه محصول بلوک‌ها را به HTML تبدیل می‌کند');
  check(det.data.data.product.views >= 1 && Array.isArray(det.data.data.related), 'بازدید محصول افزایش می‌یابد و محصولات مرتبط دارد');
  const nf = await api('GET', '/api/public/products/nope');
  check(nf.res.status === 404, 'محصول ناموجود ۴۰۴ می‌دهد');

  const created = await api('POST', '/api/cms/products', {
    title: 'محصول آزمایشی', slug: 'test-product', subtitle: 'زیرعنوان', category: 'template', price: 2500000,
    features: ['ویژگی یک', 'ویژگی دو'], status: 'published', featured: true,
    blocks: [{ type: 'heading', level: 2, text: 'معرفی' }, { type: 'paragraph', text: 'متن محصول آزمایشی' }]
  }, { cookie, csrf });
  check(created.res.status === 201 && created.data.slug === 'test-product', 'محصول جدید از پنل ساخته می‌شود');
  const pub = await api('GET', '/api/public/products/test-product');
  check(pub.res.status === 200 && pub.data.data.product.blocksHtml.includes('<h2 class="blk-heading">معرفی</h2>'), 'محصول جدید در سایت عمومی دیده می‌شود');
  const upd = await api('PUT', '/api/cms/products/' + created.data.id, { status: 'draft', title: 'محصول پیش‌نویس' }, { cookie, csrf });
  check(upd.res.status === 200, 'محصول ویرایش می‌شود');
  const hidden = await api('GET', '/api/public/products/test-product');
  check(hidden.res.status === 404, 'محصول پیش‌نویس در سایت عمومی دیده نمی‌شود');
  const bad = await api('POST', '/api/cms/products', { title: 'x', ctaHref: 'javascript:alert(1)' }, { cookie, csrf });
  check(bad.res.status === 422, 'محصول نامعتبر رد می‌شود');
  const del = await api('DELETE', '/api/cms/products/' + created.data.id, undefined, { cookie, csrf });
  check(del.res.status === 200, 'محصول حذف می‌شود');
});

await group('صفحات سفارشی', async () => {
  const site = await api('GET', '/api/public/site');
  check(Array.isArray(site.data.data.pages) && site.data.data.pages.some((p) => p.slug === 'terms') && site.data.data.pages.some((p) => p.slug === 'faq'), 'صفحات فوتر در تنظیمات عمومی برگردانده می‌شوند');
  check(site.data.data.brand && site.data.data.brand.colors.accent, 'تنظیمات برند در API عمومی موجود است');
  const pg = await api('GET', '/api/public/pages/terms');
  check(pg.res.status === 200 && pg.data.data.page.blocksHtml.includes('blk-quote'), 'صفحه سفارشی با بلوک‌ها برگردانده می‌شود');
  const nf = await api('GET', '/api/public/pages/unknown');
  check(nf.res.status === 404, 'صفحه ناموجود ۴۰۴ می‌دهد');

  const created = await api('POST', '/api/cms/pages', {
    title: 'صفحه آزمایشی', slug: 'test-page', excerpt: 'خلاصه', status: 'published', showInFooter: true,
    blocks: [{ type: 'paragraph', text: 'متن صفحه آزمایشی' }, { type: 'divider' }]
  }, { cookie, csrf });
  check(created.res.status === 201, 'صفحه جدید ساخته می‌شود');
  const site2 = await api('GET', '/api/public/site');
  check(site2.data.data.pages.some((p) => p.slug === 'test-page'), 'صفحه جدید با showInFooter در فوتر ظاهر می‌شود');
  const upd = await api('PUT', '/api/cms/pages/' + created.data.id, { showInFooter: false, status: 'draft' }, { cookie, csrf });
  const site3 = await api('GET', '/api/public/site');
  check(upd.res.status === 200 && !site3.data.data.pages.some((p) => p.slug === 'test-page'), 'صفحه پیش‌نویس از فوتر حذف می‌شود');
  const del = await api('DELETE', '/api/cms/pages/' + created.data.id, undefined, { cookie, csrf });
  check(del.res.status === 200, 'صفحه حذف می‌شود');
});

await group('ویرایشگر بلوکی و صفحات پویا', async () => {
  const noAuth = await api('POST', '/api/cms/preview', { blocks: [] });
  check(noAuth.res.status === 401, 'پیش‌نمایش بدون نشست رد می‌شود');
  const prev = await api('POST', '/api/cms/preview', { blocks: [{ type: 'paragraph', text: 'پیش‌نمایش **زنده**' }] }, { cookie, csrf });
  check(prev.res.status === 200 && prev.data.html.includes('<strong>زنده</strong>'), 'پیش‌نمایش بلوک‌ها با رندرر سرور کار می‌کند');
  const prevBad = await api('POST', '/api/cms/preview', { blocks: [{ type: 'image', src: 'javascript:alert(1)' }] }, { cookie, csrf });
  check(prevBad.res.status === 422, 'بلوک نامعتبر در پیش‌نمایش رد می‌شود');

  const art = await api('POST', '/api/cms/articles', {
    title: 'مقاله بلوکی', slug: 'block-article', excerpt: 'خلاصه', category: 'web', status: 'published',
    blocks: [{ type: 'heading', level: 2, text: 'بخش اول' }, { type: 'paragraph', text: 'واژه‌کلیدی‌منحصربه‌فرد در بلوک' }, { type: 'audio', src: 'https://example.com/a.mp3', title: 'پادکست' }]
  }, { cookie, csrf });
  check(art.res.status === 201, 'مقاله با محتوای بلوکی ساخته می‌شود');
  const pubArt = await api('GET', '/api/public/articles/block-article');
  check(pubArt.res.status === 200 && pubArt.data.data.article.contentHtml.includes('blk-audio') && pubArt.data.data.article.contentHtml.includes('بخش اول'), 'مقاله بلوکی در سایت با HTML امن رندر می‌شود');
  const search = await api('GET', '/api/public/articles?q=' + encodeURIComponent('واژه‌کلیدی‌منحصربه‌فرد'));
  check(search.data.data.items.some((a) => a.slug === 'block-article'), 'جستجوی مقاله متن بلوک‌ها را پیدا می‌کند');
  const neither = await api('POST', '/api/cms/articles', { title: 'بدون محتوا', slug: 'empty-article' }, { cookie, csrf });
  check(neither.res.status === 422, 'مقاله بدون بلوک و بدون متن رد می‌شود');
  const badBlock = await api('POST', '/api/cms/articles', { title: 'بلوک بد', blocks: [{ type: 'video', src: 'javascript:x' }] }, { cookie, csrf });
  check(badBlock.res.status === 422, 'مقاله با بلوک نامعتبر رد می‌شود');

  const pPage = await handle(new Request(ORIGIN + '/pages/terms'), env);
  const pBody = await pPage.text();
  check(pPage.status === 200 && pBody.includes('WebPage') && pBody.includes('canonical'), 'مسیر /pages/:slug متادیتای صفحه را تزریق می‌کند');
  const pProd = await handle(new Request(ORIGIN + '/products/karyar'), env);
  const pProdBody = await pProd.text();
  check(pProd.status === 200 && pProdBody.includes('"@type":"Product"'), 'مسیر /products/:slug متادیتای محصول و JSON-LD دارد');
  const sm = await (await handle(new Request(ORIGIN + '/sitemap.xml'), env)).text();
  check(sm.includes('/products/karyar') && sm.includes('/pages/terms') && sm.includes('/products/ui-kit'), 'سایت‌مپ محصولات و صفحات را دارد');
  const brandCssRes = await handle(new Request(ORIGIN + '/brand.css'), env);
  check((brandCssRes.headers.get('cache-control') || '').includes('must-revalidate'), 'brand.css با کش اعتبارسنجی مجدد سرو می‌شود');
});

console.log('\n──────────────────────────────────────────────');
console.log('نتیجه: ' + passed + ' موفق، ' + failed + ' ناموفق');
if (failed) {
  console.error('موارد ناموفق:', failures.join(' | '));
  process.exit(1);
}
