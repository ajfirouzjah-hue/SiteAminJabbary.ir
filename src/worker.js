/* نقطه ورود Worker کلادفلر — مسیریاب API، صفحات پویا و سرو فایل‌های استاتیک */
import * as pub from './api/public.js';
import * as auth from './api/auth.js';
import * as cms from './api/cms.js';
import * as crm from './api/crm.js';
import { HttpError, json, html, text, securityHeaders, isSecure } from './lib/http.js';
import { requireAuth } from './lib/auth.js';
import { injectHead, renderSitemap, renderRobots, renderRss, renderNotFound, esc } from './lib/pages.js';
import { getSettings } from './lib/content.js';
import { brandCss } from './lib/brand.js';

function xml(body) {
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}

function absUrl(origin, path) {
  if (!path) return origin + '/assets/img/favicon.svg';
  if (/^https?:\/\//i.test(path)) return path;
  return origin + (path.startsWith('/') ? path : '/' + path);
}

async function assetText(env, path, origin) {
  const res = await env.ASSETS.fetch(new Request(new URL(path, origin).toString(), { method: 'GET' }));
  if (!res.ok) return null;
  return res.text();
}

/* ======================================================================
   صفحات پویا با متادیتای اختصاصی (نمونه‌کار، مقاله، خدمت)
   ====================================================================== */
async function renderDetail(env, url, type, slug) {
  const origin = url.origin;
  const settings = await getSettings(env.DB, ['site', 'seo']);
  const site = settings.site || {};
  const seo = settings.seo || {};

  if (type === 'portfolio') {
    const row = await env.DB.prepare('SELECT * FROM projects WHERE slug = ? AND published = 1').bind(slug).first();
    if (!row) return html(renderNotFound(origin), 404);
    const tpl = await assetText(env, '/project.html', origin);
    if (!tpl) return html(renderNotFound(origin), 404);
    const page = injectHead(tpl, {
      title: row.title + ' | ' + (site.name || 'نمونه‌کار'),
      description: row.summary || seo.description || '',
      keywords: seo.keywords || '',
      url: origin + '/portfolio/' + row.slug,
      image: absUrl(origin, row.image || seo.ogImage),
      type: 'article',
      jsonLd: {
        '@context': 'https://schema.org', '@type': 'CreativeWork', name: row.title,
        description: row.summary, creator: { '@type': 'Person', name: site.name || '' },
        dateCreated: row.year || undefined, url: origin + '/portfolio/' + row.slug
      }
    });
    return html(page, 200);
  }

  if (type === 'articles') {
    const row = await env.DB.prepare("SELECT * FROM articles WHERE slug = ? AND status = 'published'").bind(slug).first();
    if (!row) return html(renderNotFound(origin), 404);
    const tpl = await assetText(env, '/article.html', origin);
    if (!tpl) return html(renderNotFound(origin), 404);
    const page = injectHead(tpl, {
      title: row.title + ' | ' + (site.name || 'مقالات'),
      description: row.excerpt || seo.description || '',
      keywords: seo.keywords || '',
      url: origin + '/articles/' + row.slug,
      image: absUrl(origin, row.cover || seo.ogImage),
      type: 'article',
      jsonLd: {
        '@context': 'https://schema.org', '@type': 'BlogPosting', headline: row.title,
        description: row.excerpt, datePublished: row.published_at || row.created_at,
        dateModified: row.updated_at, author: { '@type': 'Person', name: site.name || '' },
        publisher: { '@type': 'Person', name: site.name || '' },
        mainEntityOfPage: origin + '/articles/' + row.slug
      }
    });
    return html(page, 200);
  }

  if (type === 'products') {
    const row = await env.DB.prepare("SELECT * FROM products WHERE slug = ? AND status = 'published'").bind(slug).first();
    if (!row) return html(renderNotFound(origin), 404);
    const tpl = await assetText(env, '/product.html', origin);
    if (!tpl) return html(renderNotFound(origin), 404);
    const page = injectHead(tpl, {
      title: row.title + ' | ' + (site.name || 'محصولات'),
      description: row.subtitle || seo.description || '',
      keywords: seo.keywords || '',
      url: origin + '/products/' + row.slug,
      image: absUrl(origin, row.cover || seo.ogImage),
      type: 'product',
      jsonLd: {
        '@context': 'https://schema.org', '@type': 'Product', name: row.title,
        description: row.subtitle, image: absUrl(origin, row.cover || seo.ogImage),
        brand: { '@type': 'Person', name: site.name || '' },
        offers: { '@type': 'Offer', priceCurrency: 'IRR', price: row.price || 0, availability: 'https://schema.org/InStock', url: origin + '/products/' + row.slug }
      }
    });
    return html(page, 200);
  }

  if (type === 'pages') {
    const row = await env.DB.prepare("SELECT * FROM pages WHERE slug = ? AND status = 'published'").bind(slug).first();
    if (!row) return html(renderNotFound(origin), 404);
    const tpl = await assetText(env, '/page.html', origin);
    if (!tpl) return html(renderNotFound(origin), 404);
    const page = injectHead(tpl, {
      title: row.title + ' | ' + (site.name || ''),
      description: row.excerpt || seo.description || '',
      keywords: seo.keywords || '',
      url: origin + '/pages/' + row.slug,
      image: absUrl(origin, seo.ogImage),
      type: 'website',
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', name: row.title, description: row.excerpt, url: origin + '/pages/' + row.slug }
    });
    return html(page, 200);
  }

  // services
  const row = await env.DB.prepare('SELECT * FROM services WHERE slug = ? AND published = 1').bind(slug).first();
  if (!row) return html(renderNotFound(origin), 404);
  const tpl = await assetText(env, '/service.html', origin);
  if (!tpl) return html(renderNotFound(origin), 404);
  const page = injectHead(tpl, {
    title: row.title + ' | ' + (site.name || 'خدمات'),
    description: row.summary || seo.description || '',
    keywords: seo.keywords || '',
    url: origin + '/services/' + row.slug,
    image: absUrl(origin, seo.ogImage),
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org', '@type': 'Service', name: row.title,
      description: row.summary, provider: { '@type': 'Person', name: site.name || '' },
      areaServed: 'IR', url: origin + '/services/' + row.slug
    }
  });
  return html(page, 200);
}

async function sitemap(env, origin) {
  const [projects, articles, services, products, pages] = await Promise.all([
    env.DB.prepare('SELECT slug, updated_at FROM projects WHERE published = 1').all(),
    env.DB.prepare("SELECT slug, updated_at FROM articles WHERE status = 'published'").all(),
    env.DB.prepare('SELECT slug, updated_at FROM services WHERE published = 1').all(),
    env.DB.prepare("SELECT slug, updated_at FROM products WHERE status = 'published'").all(),
    env.DB.prepare("SELECT slug, updated_at FROM pages WHERE status = 'published'").all()
  ]);
  return renderSitemap(origin, {
    projects: projects.results || [],
    articles: articles.results || [],
    services: services.results || [],
    products: products.results || [],
    pages: pages.results || []
  });
}

/* ---------- brand.css پویا از تنظیمات هویت برند ---------- */
async function brandStylesheet(request, env) {
  const row = await env.DB.prepare("SELECT value, updated_at FROM settings WHERE key = 'brand'").first();
  const etag = '"' + (row ? String(row.updated_at).replace(/[^0-9A-Za-z]/g, '') : 'default') + '"';
  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'public, max-age=0, must-revalidate' } });
  }
  let brand = null;
  try { brand = row ? JSON.parse(row.value) : null; } catch { brand = null; }
  const css = brandCss(brand);
  return new Response(css, {
    status: 200,
    headers: { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: etag }
  });
}

async function rss(env, origin) {
  const settings = await getSettings(env.DB, ['site']);
  const rows = await env.DB.prepare(
    "SELECT slug, title, excerpt, published_at, created_at FROM articles WHERE status = 'published' ORDER BY published_at DESC LIMIT 30"
  ).all();
  return renderRss(origin, settings.site || {}, rows.results || []);
}

/* ======================================================================
   مسیریاب API
   ====================================================================== */
async function routeApi(request, env, url, method) {
  const p = url.pathname;

  if (p === '/api/health' && method === 'GET') {
    return json({ ok: true, mode: 'worker', time: new Date().toISOString() });
  }

  /* ---------- احراز هویت ---------- */
  if (p === '/api/auth/login' && method === 'POST') return auth.login(request, env, url);
  if (p === '/api/auth/logout' && method === 'POST') return auth.logout(request, env, url);
  if (p === '/api/auth/me' && method === 'GET') return auth.me(request, env);

  /* ---------- عمومی ---------- */
  if (p.startsWith('/api/public/')) {
    if (p === '/api/public/site' && method === 'GET') return pub.site(request, env);
    if (p === '/api/public/projects' && method === 'GET') return pub.listProjects(request, env, url);
    if (p === '/api/public/articles' && method === 'GET') return pub.listArticles(request, env, url);
    if (p === '/api/public/services' && method === 'GET') return pub.listServices(request, env);
    if (p === '/api/public/products' && method === 'GET') return pub.listProducts(request, env);
    if (p === '/api/public/contact' && method === 'POST') return pub.createContact(request, env, url);
    if (p === '/api/public/members' && method === 'POST') return pub.createMember(request, env, url);
    if (p === '/api/public/orders' && method === 'POST') return pub.createOrder(request, env, url);
    if (p === '/api/public/track' && method === 'POST') return pub.track(request, env, url);

    let m = p.match(/^\/api\/public\/projects\/([^/]+)$/);
    if (m && method === 'GET') return pub.getProject(request, env, decodeURIComponent(m[1]));
    m = p.match(/^\/api\/public\/articles\/([^/]+)$/);
    if (m && method === 'GET') return pub.getArticle(request, env, decodeURIComponent(m[1]));
    m = p.match(/^\/api\/public\/services\/([^/]+)$/);
    if (m && method === 'GET') return pub.getService(request, env, decodeURIComponent(m[1]));
    m = p.match(/^\/api\/public\/products\/([^/]+)$/);
    if (m && method === 'GET') return pub.getProduct(request, env, decodeURIComponent(m[1]));
    m = p.match(/^\/api\/public\/pages\/([^/]+)$/);
    if (m && method === 'GET') return pub.getPage(request, env, decodeURIComponent(m[1]));
    throw new HttpError(404, 'مسیر API یافت نشد.');
  }

  /* ---------- مدیریت محتوا (CMS) ---------- */
  if (p.startsWith('/api/cms/')) {
    const isMutation = method !== 'GET' && method !== 'HEAD';
    await requireAuth(request, env, { csrf: isMutation, url });

    if (p === '/api/cms/overview' && method === 'GET') return cms.overview(request, env);
    if (p === '/api/cms/preview' && method === 'POST') return cms.preview(request, env);
    if (p === '/api/cms/settings') {
      if (method === 'GET') return cms.getSettingsHandler(request, env);
      if (method === 'PUT') return cms.putSetting(request, env);
      throw new HttpError(405, 'متد مجاز نیست.');
    }
    const m = p.match(/^\/api\/cms\/(projects|articles|services|products|pages)(?:\/([^/]+))?$/);
    if (!m) throw new HttpError(404, 'مسیر مدیریت محتوا یافت نشد.');
    const collection = m[1];
    const id = m[2] ? decodeURIComponent(m[2]) : '';
    if (method === 'GET' && !id) return cms.list(request, env, collection);
    if (method === 'POST' && !id) return cms.create(request, env, collection);
    if (method === 'PUT' && id) return cms.update(request, env, collection, id);
    if (method === 'DELETE' && id) return cms.remove(request, env, collection, id);
    throw new HttpError(405, 'متد مجاز نیست.');
  }

  /* ---------- سرنخ‌ها و فروش (CRM) ---------- */
  if (p.startsWith('/api/crm/')) {
    const isMutation = method !== 'GET' && method !== 'HEAD';
    await requireAuth(request, env, { csrf: isMutation, url });

    if (p === '/api/crm/state' && method === 'GET') return crm.state(request, env);
    const m = p.match(/^\/api\/crm\/(orders|leads|messages|members|sales)(?:\/([^/]+))?$/);
    if (!m) throw new HttpError(404, 'مسیر CRM یافت نشد.');
    const collection = m[1];
    const id = m[2] ? decodeURIComponent(m[2]) : '';
    if (method === 'POST' && !id) return crm.create(request, env, collection);
    if (method === 'PUT' && id) return crm.update(request, env, collection, id);
    if (method === 'DELETE' && id) return crm.remove(request, env, collection, id);
    throw new HttpError(405, 'متد مجاز نیست.');
  }

  throw new HttpError(404, 'مسیر API یافت نشد.');
}

/* ======================================================================
   ورود اصلی
   ====================================================================== */
export async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  let response;

  try {
    if (path.startsWith('/api/')) {
      response = await routeApi(request, env, url, method);
    } else if (method !== 'GET' && method !== 'HEAD') {
      response = text('Method Not Allowed', 405, { Allow: 'GET, HEAD' });
    } else if (path === '/sitemap.xml') {
      response = xml(await sitemap(env, url.origin));
    } else if (path === '/robots.txt') {
      response = text(renderRobots(url.origin), 200, { 'Cache-Control': 'public, max-age=3600' });
    } else if (path === '/rss.xml') {
      response = xml(await rss(env, url.origin));
    } else if (path === '/brand.css') {
      response = await brandStylesheet(request, env);
    } else if (/^\/(portfolio|articles|services|products|pages)\/[^/]+\/?$/.test(path)) {
      const m = path.match(/^\/(portfolio|articles|services|products|pages)\/([^/]+)\/?$/);
      response = await renderDetail(env, url, m[1], decodeURIComponent(m[2]));
    } else {
      const assetRes = await env.ASSETS.fetch(request);
      response = new Response(assetRes.body, { status: assetRes.status, statusText: assetRes.statusText, headers: new Headers(assetRes.headers) });
    }
  } catch (err) {
    if (err instanceof HttpError) {
      const headers = {};
      if (err.extra && err.extra.retryAfter) headers['Retry-After'] = String(err.extra.retryAfter);
      const body = { ok: false, error: err.message };
      if (err.extra && err.extra.errors) body.errors = err.extra.errors;
      response = json(body, err.status, headers);
    } else {
      console.error('[worker] unexpected error:', err && err.stack ? err.stack : err);
      response = path.startsWith('/api/')
        ? json({ ok: false, error: 'خطای داخلی سرور.' }, 500)
        : html('<h1>خطای داخلی سرور</h1>', 500);
    }
  }

  return securityHeaders(response, { secure: isSecure(request, url) });
}

export default {
  async fetch(request, env, ctx) {
    return handle(request, env);
  }
};

export { esc };
