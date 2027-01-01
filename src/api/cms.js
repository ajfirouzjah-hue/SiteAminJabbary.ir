/* API مدیریت محتوا (CMS) — نمونه‌کارها، مقالات، خدمات و تنظیمات سایت */
import { json, readJson, HttpError, nowIso, newId } from '../lib/http.js';
import { getSettings, mapProject, mapArticle, mapService, mapProduct, mapPage, uniqueSlug, SETTING_KEYS } from '../lib/content.js';
import { validateProject, validateArticle, validateService, validateProduct, validatePage, validateSetting } from '../lib/validate.js';
import { renderMarkdown } from '../lib/markdown.js';
import { renderBlocks, blocksToPlain, validateBlocks } from '../lib/blocks.js';

const TABLES = { projects: 'projects', articles: 'articles', services: 'services', products: 'products', pages: 'pages' };
const PREFIX = { projects: 'prj', articles: 'art', services: 'srv', products: 'prd', pages: 'page' };

function tableOf(collection) {
  if (!TABLES[collection]) throw new HttpError(404, 'مجموعه محتوایی یافت نشد.');
  return TABLES[collection];
}

function validateBy(collection, body, opts) {
  if (collection === 'projects') return validateProject(body, opts);
  if (collection === 'articles') return validateArticle(body, opts);
  if (collection === 'products') return validateProduct(body, opts);
  if (collection === 'pages') return validatePage(body, opts);
  return validateService(body, opts);
}

/* ---------- نمای کلی محتوا ---------- */
export async function overview(request, env) {
  const db = env.DB;
  const one = async (sql) => (await db.prepare(sql).first()) || {};
  const counts = {
    projects: (await one('SELECT COUNT(*) AS c FROM projects')).c || 0,
    projectsPublished: (await one('SELECT COUNT(*) AS c FROM projects WHERE published = 1')).c || 0,
    articles: (await one('SELECT COUNT(*) AS c FROM articles')).c || 0,
    articlesPublished: (await one("SELECT COUNT(*) AS c FROM articles WHERE status = 'published'")).c || 0,
    articlesDraft: (await one("SELECT COUNT(*) AS c FROM articles WHERE status = 'draft'")).c || 0,
    services: (await one('SELECT COUNT(*) AS c FROM services')).c || 0,
    servicesPublished: (await one('SELECT COUNT(*) AS c FROM services WHERE published = 1')).c || 0,
    articleViews: (await one('SELECT COALESCE(SUM(views), 0) AS c FROM articles')).c || 0,
    products: (await one('SELECT COUNT(*) AS c FROM products')).c || 0,
    productsPublished: (await one("SELECT COUNT(*) AS c FROM products WHERE status = 'published'")).c || 0,
    pages: (await one('SELECT COUNT(*) AS c FROM pages')).c || 0,
    pagesPublished: (await one("SELECT COUNT(*) AS c FROM pages WHERE status = 'published'")).c || 0,
    ordersNew: (await one("SELECT COUNT(*) AS c FROM orders WHERE status = 'new'")).c || 0,
    messagesNew: (await one("SELECT COUNT(*) AS c FROM messages WHERE status = 'new'")).c || 0
  };
  const recentArticles = await db.prepare(
    'SELECT id, slug, title, status, category, views, published_at, updated_at, created_at, excerpt, cover, tags, featured FROM articles ORDER BY updated_at DESC LIMIT 5'
  ).all();
  const recentProjects = await db.prepare('SELECT * FROM projects ORDER BY updated_at DESC LIMIT 5').all();
  return json({
    ok: true,
    data: {
      counts,
      recentArticles: (recentArticles.results || []).map((r) => mapArticle(r, { list: true })),
      recentProjects: (recentProjects.results || []).map(mapProject),
      generatedAt: nowIso()
    }
  });
}

/* ---------- فهرست ---------- */
export async function list(request, env, collection) {
  const table = tableOf(collection);
  let rows;
  if (collection === 'projects') {
    rows = await env.DB.prepare('SELECT * FROM projects ORDER BY sort ASC, created_at DESC').all();
    return json({ ok: true, data: (rows.results || []).map(mapProject) });
  }
  if (collection === 'services') {
    rows = await env.DB.prepare('SELECT * FROM services ORDER BY sort ASC, created_at ASC').all();
    return json({ ok: true, data: (rows.results || []).map((r) => mapService(r, true)) });
  }
  if (collection === 'products') {
    rows = await env.DB.prepare('SELECT * FROM products ORDER BY sort ASC, created_at DESC').all();
    return json({ ok: true, data: (rows.results || []).map((r) => mapProduct(r, { html: '' })) });
  }
  if (collection === 'pages') {
    rows = await env.DB.prepare('SELECT * FROM pages ORDER BY sort ASC, created_at ASC').all();
    return json({ ok: true, data: (rows.results || []).map((r) => mapPage(r, { html: '' })) });
  }
  rows = await env.DB.prepare('SELECT * FROM articles ORDER BY updated_at DESC').all();
  return json({
    ok: true,
    data: (rows.results || []).map((r) => {
      const a = mapArticle(r, { html: '' });
      a.contentHtml = renderMarkdown(r.content);
      return a;
    })
  });
}

/* ---------- ایجاد ---------- */
export async function create(request, env, collection) {
  const table = tableOf(collection);
  const body = await readJson(request, 96 * 1024);
  const { ok, errors, value } = validateBy(collection, body, { partial: false });
  if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });

  value.slug = await uniqueSlug(env.DB, table, value.slug);
  const now = nowIso();
  const id = newId(PREFIX[collection]);

  if (collection === 'projects') {
    await env.DB.prepare(
      'INSERT INTO projects (id, slug, title, category, summary, challenge, solution, tools, year, role, image, link, accent, icon, featured, published, sort, created_at, updated_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.slug, value.title, value.category, value.summary, value.challenge, value.solution, JSON.stringify(value.tools),
      value.year, value.role, value.image, value.link, value.accent, value.icon, value.featured, value.published, value.sort, now, now).run();
  } else if (collection === 'articles') {
    if (Array.isArray(value.blocks) && value.blocks.length) value.content = blocksToPlain(value.blocks);
    await env.DB.prepare(
      'INSERT INTO articles (id, slug, title, excerpt, content, blocks, cover, category, tags, status, featured, views, published_at, created_at, updated_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.slug, value.title, value.excerpt, value.content, JSON.stringify(value.blocks || []), value.cover, value.category, JSON.stringify(value.tags),
      value.status, value.featured, 0, value.published_at, now, now).run();
  } else if (collection === 'products') {
    await env.DB.prepare(
      'INSERT INTO products (id, slug, title, subtitle, category, price, price_label, cover, icon, features, blocks, cta_label, cta_href, status, featured, sort, views, created_at, updated_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.slug, value.title, value.subtitle, value.category, value.price, value.price_label, value.cover, value.icon,
      JSON.stringify(value.features), JSON.stringify(value.blocks || []), value.cta_label, value.cta_href, value.status, value.featured, value.sort, 0, now, now).run();
  } else if (collection === 'pages') {
    await env.DB.prepare(
      'INSERT INTO pages (id, slug, title, excerpt, blocks, status, show_in_footer, sort, created_at, updated_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.slug, value.title, value.excerpt, JSON.stringify(value.blocks || []), value.status, value.show_in_footer, value.sort, now, now).run();
  } else {
    await env.DB.prepare(
      'INSERT INTO services (id, slug, title, icon, summary, description, features, price_from, duration, sort, published, created_at, updated_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.slug, value.title, value.icon, value.summary, value.description, JSON.stringify(value.features),
      value.price_from, value.duration, value.sort, value.published, now, now).run();
  }
  return json({ ok: true, id, slug: value.slug }, 201);
}

/* ---------- ویرایش ---------- */
export async function update(request, env, collection, id) {
  const table = tableOf(collection);
  const existing = await env.DB.prepare('SELECT * FROM ' + table + ' WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError(404, 'مورد مورد نظر پیدا نشد.');
  const body = await readJson(request, 96 * 1024);
  const { ok, errors, value } = validateBy(collection, body, { partial: true });
  if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });

  if (value.slug) value.slug = await uniqueSlug(env.DB, table, value.slug, id);
  if (collection === 'articles') {
    if (value.status === 'published' && !existing.published_at && !value.published_at) value.published_at = nowIso();
    if (value.status === 'draft' && Object.prototype.hasOwnProperty.call(value, 'status') && !Object.prototype.hasOwnProperty.call(value, 'published_at')) {
      // انتشار مجدد بعداً تاریخ جدید می‌گیرد
      value.published_at = existing.published_at;
    }
    if (Array.isArray(value.blocks)) value.content = value.blocks.length ? blocksToPlain(value.blocks) : (Object.prototype.hasOwnProperty.call(value, 'content') ? value.content : existing.content || '');
  }
  if (value.blocks) value.blocks = JSON.stringify(value.blocks);
  if (value.tools) value.tools = JSON.stringify(value.tools);
  if (value.tags) value.tags = JSON.stringify(value.tags);
  if (value.features) value.features = JSON.stringify(value.features);

  const keys = Object.keys(value);
  if (!keys.length) throw new HttpError(422, 'داده‌ای برای ذخیره ارسال نشده است.');
  const sql = 'UPDATE ' + table + ' SET ' + keys.map((k) => k + ' = ?').join(', ') + ', updated_at = ? WHERE id = ?';
  const args = keys.map((k) => value[k]);
  await env.DB.prepare(sql).bind(...args, nowIso(), id).run();
  return json({ ok: true, id });
}

/* ---------- حذف ---------- */
export async function remove(request, env, collection, id) {
  const table = tableOf(collection);
  const existing = await env.DB.prepare('SELECT id FROM ' + table + ' WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError(404, 'مورد مورد نظر پیدا نشد.');
  await env.DB.prepare('DELETE FROM ' + table + ' WHERE id = ?').bind(id).run();
  return json({ ok: true, id });
}

/* ---------- پیش‌نمایش زنده بلوک‌ها (همان رندرر سرور) ---------- */
export async function preview(request, env) {
  const body = await readJson(request, 256 * 1024);
  const rb = validateBlocks(body.blocks);
  if (!rb.ok) throw new HttpError(422, rb.error);
  return json({ ok: true, html: renderBlocks(rb.value), plain: blocksToPlain(rb.value).slice(0, 300) });
}

/* ---------- تنظیمات سایت ---------- */
export async function getSettingsHandler(request, env) {
  const settings = await getSettings(env.DB, SETTING_KEYS);
  return json({ ok: true, data: settings });
}

export async function putSetting(request, env) {
  const body = await readJson(request, 256 * 1024);
  const { ok, errors, value } = validateSetting(body);
  if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
  const now = nowIso();
  await env.DB.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
  ).bind(value.key, value.value, now).run();
  return json({ ok: true, key: value.key, value: JSON.parse(value.value) });
}
