/* کمک‌تابع‌های مشترک محتوا: خواندن تنظیمات، نگاشت ردیف‌های D1 به آبجکت API */

export const SETTING_KEYS = ['site', 'hero', 'about', 'skills', 'software', 'process', 'form', 'categories', 'articleCategories', 'seo', 'brand'];

function parseJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

export async function getSettings(db, keys = SETTING_KEYS) {
  const rows = await db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const row of rows.results || []) {
    if (keys.includes(row.key)) map[row.key] = parseJson(row.value, null);
  }
  const out = {};
  for (const key of keys) out[key] = map[key] === undefined ? null : map[key];
  return out;
}

export function mapProject(row) {
  if (!row) return null;
  return {
    id: row.id, slug: row.slug, title: row.title, category: row.category, summary: row.summary,
    challenge: row.challenge, solution: row.solution, tools: parseJson(row.tools, []),
    year: row.year, role: row.role, image: row.image, link: row.link, accent: row.accent,
    icon: row.icon, featured: !!row.featured, published: !!row.published, sort: row.sort,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

export function mapService(row, withHtml = false) {
  if (!row) return null;
  const out = {
    id: row.id, slug: row.slug, title: row.title, icon: row.icon, summary: row.summary,
    features: parseJson(row.features, []), priceFrom: row.price_from, duration: row.duration,
    sort: row.sort, published: !!row.published, createdAt: row.created_at, updatedAt: row.updated_at
  };
  if (withHtml) {
    out.description = row.description;
    out.descriptionHtml = row.description_html || '';
  }
  return out;
}

export function mapArticle(row, { list = false, html = '' } = {}) {
  if (!row) return null;
  const base = {
    id: row.id, slug: row.slug, title: row.title, excerpt: row.excerpt, cover: row.cover,
    category: row.category, tags: parseJson(row.tags, []), status: row.status,
    featured: !!row.featured, views: row.views, publishedAt: row.published_at,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
  if (list) {
    const len = Number(row.content_length || 0);
    base.readingMinutes = Math.max(1, Math.round(len / 900));
  } else {
    base.content = row.content;
    base.blocks = parseJson(row.blocks || '[]', []);
    base.contentHtml = html;
    base.readingMinutes = Math.max(1, Math.round(String(row.content || '').length / 900));
  }
  return base;
}

export function mapProduct(row, { html = '', list = false } = {}) {
  if (!row) return null;
  const base = {
    id: row.id, slug: row.slug, title: row.title, subtitle: row.subtitle, category: row.category,
    price: row.price, priceLabel: row.price_label, cover: row.cover, icon: row.icon,
    features: parseJson(row.features, []), ctaLabel: row.cta_label, ctaHref: row.cta_href,
    status: row.status, featured: !!row.featured, sort: row.sort, views: row.views,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
  if (!list) {
    base.blocks = parseJson(row.blocks || '[]', []);
    base.blocksHtml = html;
  }
  return base;
}

export function mapPage(row, { html = '', list = false } = {}) {
  if (!row) return null;
  const base = {
    id: row.id, slug: row.slug, title: row.title, excerpt: row.excerpt, status: row.status,
    showInFooter: !!row.show_in_footer, sort: row.sort, createdAt: row.created_at, updatedAt: row.updated_at
  };
  if (!list) {
    base.blocks = parseJson(row.blocks || '[]', []);
    base.blocksHtml = html;
  }
  return base;
}

export function parseTags(value) {
  try {
    const arr = JSON.parse(value || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function slugExists(db, table, slug, excludeId = '') {
  return db.prepare('SELECT id FROM ' + table + ' WHERE slug = ? AND id != ?').bind(slug, excludeId).first();
}

export async function uniqueSlug(db, table, base, excludeId = '') {
  let slug = base;
  let i = 2;
  while (await slugExists(db, table, slug, excludeId)) {
    slug = base + '-' + i;
    i += 1;
  }
  return slug;
}
