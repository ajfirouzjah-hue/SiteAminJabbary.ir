/* API عمومی — محتوای سایت، فرم‌ها و رهگیری */
import { json, readJson, HttpError, nowIso, newId, getIp, sameOrigin } from '../lib/http.js';
import { enforceRateLimit, rateKey } from '../lib/auth.js';
import { getSettings, mapProject, mapArticle, mapService, mapProduct, mapPage, parseTags } from '../lib/content.js';
import { renderMarkdown } from '../lib/markdown.js';
import { renderBlocks, blocksToPlain } from '../lib/blocks.js';
import {
  validateContact, validateMember, validateOrder, validateTrack, cleanText
} from '../lib/validate.js';

function parseJsonField(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

export async function site(request, env) {
  const settings = await getSettings(env.DB);
  const pages = await env.DB.prepare(
    "SELECT slug, title FROM pages WHERE status = 'published' AND show_in_footer = 1 ORDER BY sort ASC, created_at ASC"
  ).all();
  return json({ ok: true, data: Object.assign({}, settings, { pages: pages.results || [] }) });
}

/* محتوای بلوکی در اولویت است؛ در نبود بلوک، متن Markdown قدیمی رندر می‌شود */
function articleHtml(row) {
  const blocks = parseTags(row.blocks || '[]');
  if (Array.isArray(blocks) && blocks.length) return renderBlocks(blocks);
  return renderMarkdown(String(row.content || '').replace(/^\s*#\s+[^\n]*\n+/, ''));
}

function serviceHtml(row) {
  const blocks = parseTags(row.blocks || '[]');
  if (Array.isArray(blocks) && blocks.length) return renderBlocks(blocks);
  return renderMarkdown(row.description || '');
}

export async function listProjects(request, env, url) {
  const category = cleanText(url.searchParams.get('category'), 30);
  const featured = url.searchParams.get('featured');
  let sql = 'SELECT * FROM projects WHERE published = 1';
  const args = [];
  if (category) { sql += ' AND category = ?'; args.push(category); }
  if (featured === '1') sql += ' AND featured = 1';
  sql += ' ORDER BY sort ASC, created_at DESC';
  const rows = await env.DB.prepare(sql).bind(...args).all();
  return json({ ok: true, data: (rows.results || []).map(mapProject) });
}

export async function getProject(request, env, slug) {
  const row = await env.DB.prepare('SELECT * FROM projects WHERE slug = ? AND published = 1').bind(slug).first();
  if (!row) throw new HttpError(404, 'نمونه‌کار مورد نظر پیدا نشد.');
  const related = await env.DB.prepare(
    'SELECT * FROM projects WHERE published = 1 AND category = ? AND id != ? ORDER BY sort ASC LIMIT 3'
  ).bind(row.category, row.id).all();
  return json({ ok: true, data: { project: mapProject(row), related: (related.results || []).map(mapProject) } });
}

export async function listArticles(request, env, url) {
  const category = cleanText(url.searchParams.get('category'), 40);
  const q = cleanText(url.searchParams.get('q'), 80);
  const limit = Math.max(1, Math.min(Number(url.searchParams.get('limit')) || 12, 50));
  const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
  const where = ["status = 'published'"];
  const args = [];
  if (category) { where.push('category = ?'); args.push(category); }
  if (q) {
    const like = '%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
    where.push("(title LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\')");
    args.push(like, like, like);
  }
  const whereSql = where.join(' AND ');
  const totalRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM articles WHERE ' + whereSql).bind(...args).first();
  const rows = await env.DB.prepare(
    'SELECT id, slug, title, excerpt, cover, category, tags, status, featured, views, published_at, created_at, updated_at, LENGTH(content) AS content_length ' +
    'FROM articles WHERE ' + whereSql + ' ORDER BY featured DESC, COALESCE(published_at, created_at) DESC LIMIT ? OFFSET ?'
  ).bind(...args, limit, offset).all();
  return json({
    ok: true,
    data: {
      items: (rows.results || []).map((r) => mapArticle(r, { list: true })),
      total: totalRow ? totalRow.c : 0,
      limit, offset
    }
  });
}

export async function getArticle(request, env, slug) {
  const row = await env.DB.prepare("SELECT * FROM articles WHERE slug = ? AND status = 'published'").bind(slug).first();
  if (!row) throw new HttpError(404, 'مقاله مورد نظر پیدا نشد.');
  await env.DB.prepare('UPDATE articles SET views = views + 1 WHERE id = ?').bind(row.id).run();
  row.views = (Number(row.views) || 0) + 1;
  const related = await env.DB.prepare(
    "SELECT id, slug, title, excerpt, cover, category, tags, status, featured, views, published_at, created_at, updated_at, LENGTH(content) AS content_length " +
    "FROM articles WHERE status = 'published' AND category = ? AND id != ? ORDER BY published_at DESC LIMIT 3"
  ).bind(row.category, row.id).all();
  return json({
    ok: true,
    data: {
      article: mapArticle(row, { html: articleHtml(row) }),
      related: (related.results || []).map((r) => mapArticle(r, { list: true }))
    }
  });
}

/* ---------- محصولات ---------- */
export async function listProducts(request, env) {
  const rows = await env.DB.prepare(
    "SELECT id, slug, title, subtitle, category, price, price_label, cover, icon, features, cta_label, cta_href, status, featured, sort, views, created_at, updated_at FROM products WHERE status = 'published' ORDER BY sort ASC, created_at DESC"
  ).all();
  return json({ ok: true, data: (rows.results || []).map((r) => mapProduct(r, { list: true })) });
}

export async function getProduct(request, env, slug) {
  const row = await env.DB.prepare("SELECT * FROM products WHERE slug = ? AND status = 'published'").bind(slug).first();
  if (!row) throw new HttpError(404, 'محصول مورد نظر پیدا نشد.');
  await env.DB.prepare('UPDATE products SET views = views + 1 WHERE id = ?').bind(row.id).run();
  row.views = (Number(row.views) || 0) + 1;
  const related = await env.DB.prepare(
    "SELECT id, slug, title, subtitle, category, price, price_label, cover, icon, features, cta_label, cta_href, status, featured, sort, views, created_at, updated_at FROM products WHERE status = 'published' AND id != ? ORDER BY sort ASC LIMIT 3"
  ).bind(row.id).all();
  const blocks = parseTags(row.blocks || '[]');
  return json({
    ok: true,
    data: {
      product: mapProduct(row, { html: renderBlocks(blocks) }),
      related: (related.results || []).map((r) => mapProduct(r, { list: true }))
    }
  });
}

/* ---------- صفحات سفارشی ---------- */
export async function getPage(request, env, slug) {
  const row = await env.DB.prepare("SELECT * FROM pages WHERE slug = ? AND status = 'published'").bind(slug).first();
  if (!row) throw new HttpError(404, 'صفحه مورد نظر پیدا نشد.');
  const blocks = parseTags(row.blocks || '[]');
  return json({ ok: true, data: { page: mapPage(row, { html: renderBlocks(blocks) }) } });
}

export async function listServices(request, env) {
  const rows = await env.DB.prepare('SELECT * FROM services WHERE published = 1 ORDER BY sort ASC, created_at ASC').all();
  return json({ ok: true, data: (rows.results || []).map((r) => mapService(r, false)) });
}

export async function getService(request, env, slug) {
  const row = await env.DB.prepare('SELECT * FROM services WHERE slug = ? AND published = 1').bind(slug).first();
  if (!row) throw new HttpError(404, 'خدمت مورد نظر پیدا نشد.');
  const others = await env.DB.prepare('SELECT * FROM services WHERE published = 1 AND id != ? ORDER BY sort ASC LIMIT 4').bind(row.id).all();
  const blocks = parseTags(row.blocks || '[]');
  return json({
    ok: true,
    data: {
      service: mapService(Object.assign({}, row, { description_html: serviceHtml(row), blocks }), true),
      others: (others.results || []).map((r) => mapService(r, false))
    }
  });
}

/* ---------- فرم تماس ---------- */
export async function createContact(request, env, url) {
  await enforceRateLimit(env.DB, rateKey(request, 'contact'), 6, 600, 'تعداد پیام‌های ارسالی زیاد است؛ چند دقیقه دیگر دوباره تلاش کنید.');
  if (!sameOrigin(request, url)) throw new HttpError(403, 'مبدأ درخواست مجاز نیست.');
  const body = await readJson(request, 16 * 1024);
  if (body.website) return json({ ok: true, id: 'ignored' }, 200);
  const { ok, errors, value } = validateContact(body);
  if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
  const now = nowIso();
  const id = newId('msg');
  await env.DB.prepare(
    'INSERT INTO messages (id, name, contact, subject, message, status, visitor_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, value.name, value.contact, value.subject, value.message, 'new', value.visitorId, now, now).run();
  return json({ ok: true, id }, 201);
}

/* ---------- عضویت خبرنامه ---------- */
export async function createMember(request, env, url) {
  await enforceRateLimit(env.DB, rateKey(request, 'member'), 6, 600, 'تعداد درخواست‌ها زیاد است؛ چند دقیقه دیگر تلاش کنید.');
  if (!sameOrigin(request, url)) throw new HttpError(403, 'مبدأ درخواست مجاز نیست.');
  const body = await readJson(request, 8 * 1024);
  if (body.website) return json({ ok: true, id: 'ignored' }, 200);
  const { ok, errors, value } = validateMember(body);
  if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
  const existing = await env.DB.prepare('SELECT id FROM members WHERE email = ?').bind(value.email).first();
  if (existing) throw new HttpError(409, 'این ایمیل قبلاً در خبرنامه ثبت شده است.');
  const id = newId('mem');
  await env.DB.prepare(
    'INSERT INTO members (id, name, email, interest, status, source, visitor_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, value.name, value.email, value.interest, 'active', value.source, value.visitorId, nowIso()).run();
  return json({ ok: true, id }, 201);
}

/* ---------- ثبت سفارش ---------- */
async function nextOrderCode(db) {
  const year = new Date().getFullYear();
  const row = await db.prepare('SELECT COUNT(*) AS c FROM orders').first();
  let n = (row ? row.c : 0) + 1;
  for (let i = 0; i < 30; i++) {
    const code = 'ORD-' + year + '-' + String(n).padStart(4, '0');
    const exists = await db.prepare('SELECT id FROM orders WHERE code = ?').bind(code).first();
    if (!exists) return code;
    n += 1;
  }
  return 'ORD-' + year + '-' + Date.now().toString(36).toUpperCase();
}

export async function createOrder(request, env, url) {
  await enforceRateLimit(env.DB, rateKey(request, 'order'), 5, 600, 'تعداد درخواست‌های ثبت سفارش زیاد است؛ چند دقیقه دیگر تلاش کنید.');
  if (!sameOrigin(request, url)) throw new HttpError(403, 'مبدأ درخواست مجاز نیست.');
  const body = await readJson(request, 32 * 1024);
  if (body.website) return json({ ok: true, id: 'ignored' }, 200);
  const { ok, errors, value } = validateOrder(body);
  if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
  const now = nowIso();
  const id = newId('ord');
  const code = await nextOrderCode(env.DB);
  await env.DB.prepare(
    'INSERT INTO orders (id, code, name, contact, service, budget, timeline, description, status, priority, admin_note, visitor_id, created_at, updated_at) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, code, value.name, value.contact, value.service, value.budget, value.timeline, value.description, 'new', 'normal', '', value.visitorId, now, now).run();

  // ایجاد خودکار سرنخ در قیف فروش
  await env.DB.prepare(
    'INSERT INTO leads (id, name, contact, service, source, status, value, note, order_id, visitor_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(newId('lead'), value.name, value.contact, value.service, 'order', 'new', 0, 'ایجاد خودکار از سفارش ' + code + ': ' + value.description.slice(0, 140), id, value.visitorId, now, now).run();

  return json({ ok: true, id, code }, 201);
}

/* ---------- رهگیری رویدادها ---------- */
export async function track(request, env, url) {
  await enforceRateLimit(env.DB, rateKey(request, 'track'), 240, 60, 'نرخ درخواست‌ها بالا است.');
  if (!sameOrigin(request, url)) throw new HttpError(403, 'مبدأ درخواست مجاز نیست.');
  const body = await readJson(request, 24 * 1024);
  const parsed = validateTrack(body);
  if (!parsed.ok) throw new HttpError(422, parsed.error || 'داده نامعتبر است.');
  const { visitorId, sessionId, events } = parsed.value;
  if (events.length) {
    const stmts = events.map((ev) => env.DB.prepare(
      'INSERT INTO events (id, visitor_id, session_id, type, page, section, project_id, category, target, meta, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(newId('ev'), visitorId, sessionId, ev.type, ev.page, ev.section, ev.projectId, ev.category, ev.target, JSON.stringify(ev.meta || {}), ev.ts));
    await env.DB.batch(stmts);
  }
  // پاک‌سازی رویدادهای قدیمی‌تر از ۱۸۰ روز
  const cutoff = new Date(Date.now() - 180 * 86400000).toISOString();
  await env.DB.prepare('DELETE FROM events WHERE ts < ?').bind(cutoff).run();
  return json({ ok: true, accepted: events.length });
}

export { parseJsonField };
