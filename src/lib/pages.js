/* ساخت متادیتای صفحات پویا، سایت‌مپ، robots و RSS */

export function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function injectHead(template, meta) {
  const title = esc(meta.title || '');
  const desc = esc(meta.description || '');
  const url = esc(meta.url || '');
  const image = esc(meta.image || '');
  const type = esc(meta.type || 'website');
  const jsonLd = meta.jsonLd ? '<script type="application/ld+json">' + JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c') + '</script>' : '';
  const tags = [
    '<title>' + title + '</title>',
    '<meta name="description" content="' + desc + '" />',
    meta.keywords ? '<meta name="keywords" content="' + esc(meta.keywords) + '" />' : '',
    url ? '<link rel="canonical" href="' + url + '" />' : '',
    '<meta property="og:title" content="' + title + '" />',
    '<meta property="og:description" content="' + desc + '" />',
    '<meta property="og:type" content="' + type + '" />',
    url ? '<meta property="og:url" content="' + url + '" />' : '',
    image ? '<meta property="og:image" content="' + image + '" />' : '',
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:title" content="' + title + '" />',
    '<meta name="twitter:description" content="' + desc + '" />',
    jsonLd
  ].filter(Boolean).join('\n  ');
  return String(template).replace('<!--PAGE_HEAD-->', tags);
}

export function renderSitemap(origin, { projects = [], articles = [], services = [], products = [], pages = [] }) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: '/', prio: '1.0', freq: 'weekly' },
    { loc: '/portfolio', prio: '0.9', freq: 'weekly' },
    { loc: '/services', prio: '0.9', freq: 'monthly' },
    { loc: '/products', prio: '0.9', freq: 'weekly' },
    { loc: '/articles', prio: '0.8', freq: 'weekly' },
    { loc: '/order', prio: '0.8', freq: 'monthly' },
    { loc: '/about', prio: '0.6', freq: 'monthly' },
    { loc: '/contact', prio: '0.6', freq: 'monthly' }
  ];
  for (const p of projects) urls.push({ loc: '/portfolio/' + p.slug, lastmod: (p.updated_at || '').slice(0, 10), prio: '0.7', freq: 'monthly' });
  for (const s of services) urls.push({ loc: '/services/' + s.slug, lastmod: (s.updated_at || '').slice(0, 10), prio: '0.7', freq: 'monthly' });
  for (const a of articles) urls.push({ loc: '/articles/' + a.slug, lastmod: (a.updated_at || '').slice(0, 10), prio: '0.7', freq: 'monthly' });
  for (const p of products) urls.push({ loc: '/products/' + p.slug, lastmod: (p.updated_at || '').slice(0, 10), prio: '0.8', freq: 'weekly' });
  for (const pg of pages) urls.push({ loc: '/pages/' + pg.slug, lastmod: (pg.updated_at || '').slice(0, 10), prio: '0.5', freq: 'monthly' });

  const body = urls.map((u) =>
    '  <url>\n    <loc>' + esc(origin + u.loc) + '</loc>\n    <lastmod>' + (u.lastmod || today) + '</lastmod>\n    <changefreq>' + u.freq + '</changefreq>\n    <priority>' + u.prio + '</priority>\n  </url>'
  ).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + '\n</urlset>\n';
}

export function renderRobots(origin) {
  return 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /crm\nDisallow: /api/\n\nSitemap: ' + origin + '/sitemap.xml\n';
}

export function renderRss(origin, site, articles) {
  const items = articles.map((a) => {
    const link = origin + '/articles/' + a.slug;
    const date = new Date(a.published_at || a.created_at || Date.now()).toUTCString();
    return '    <item>\n      <title>' + esc(a.title) + '</title>\n      <link>' + esc(link) + '</link>\n      <guid>' + esc(link) + '</guid>\n      <pubDate>' + date + '</pubDate>\n      <description>' + esc(a.excerpt || '') + '</description>\n    </item>';
  }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>' + esc(site.name || 'وب‌سایت') + '</title>\n    <link>' + esc(origin) + '</link>\n    <description>' + esc(site.tagline || '') + '</description>\n    <language>fa-IR</language>\n' + items + '\n  </channel>\n</rss>\n';
}

export function renderNotFound(origin) {
  return '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="robots" content="noindex" /><title>صفحه پیدا نشد | ' + esc(origin) + '</title>' +
    '<link rel="stylesheet" href="/assets/css/tokens.css" /><link rel="stylesheet" href="/assets/css/base.css" /><link rel="stylesheet" href="/assets/css/components.css" /><link rel="stylesheet" href="/assets/css/site.css" /></head>' +
    '<body><main class="section"><div class="container empty" style="padding:120px 20px">' +
    '<h1 style="font-size:var(--fs-2xl);font-weight:900;margin-bottom:12px">۴۰۴ — این صفحه پیدا نشد</h1>' +
    '<p style="color:var(--text-muted);margin-bottom:24px">ممکن است آدرس تغییر کرده باشد یا محتوا حذف شده باشد.</p>' +
    '<a class="btn btn-primary" href="/">بازگشت به صفحه اصلی</a></div></main></body></html>';
}
