#!/usr/bin/env node
/* ساخت خروجی انتشار: کپی public به dist/public و نسخه‌گذاری دارایی‌های CSS/JS در HTML */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'public');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(DIST, 'public');
const CFG_PATH = path.join(ROOT, 'wrangler.jsonc');
const DB_NAME = 'amin-site-db';
const PLACEHOLDER = '00000000-0000-0000-0000-000000000000';
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const REQUIRED = [
  'index.html', 'portfolio.html', 'project.html', 'articles.html', 'article.html',
  'services.html', 'service.html', 'products.html', 'product.html', 'page.html',
  'order.html', 'about.html', 'contact.html',
  'login.html', 'admin.html', 'crm.html'
];

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else if (entry.isFile()) fs.copyFileSync(src, dst);
  }
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function hashOf(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
}

if (!fs.existsSync(SRC)) {
  console.error('پوشه public پیدا نشد.');
  process.exit(1);
}

fs.rmSync(DIST, { recursive: true, force: true });
copyDir(SRC, OUT);

const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(OUT, f)));
if (missing.length) {
  console.error('فایل‌های الزامی موجود نیستند:', missing.join(', '));
  process.exit(1);
}

// نسخه‌گذاری دارایی‌ها
const assets = walk(path.join(OUT, 'assets')).filter((f) => /\.(css|js)$/.test(f));
const versions = {};
for (const file of assets) {
  const rel = '/' + path.relative(OUT, file).split(path.sep).join('/');
  versions[rel] = hashOf(file);
}

const htmlFiles = walk(OUT).filter((f) => f.endsWith('.html'));
let rewritten = 0;
for (const file of htmlFiles) {
  let content = fs.readFileSync(file, 'utf8');
  const next = content.replace(/(href|src)="(\/assets\/[^"?#]+\.(?:css|js))(?:\?v=[^"]*)?"/g, (m, attr, url) => {
    if (!versions[url]) return m;
    rewritten += 1;
    return attr + '="' + url + '?v=' + versions[url] + '"';
  });
  if (next !== content) fs.writeFileSync(file, next, 'utf8');
}

/* ==========================================================================
   آماده‌سازی خودکار D1 در محیط CI کلادفلر (یا هر محیط دارای CLOUDFLARE_API_TOKEN)
   اگر database_id هنوز جایگزین نشده باشد: پایگاه داده ساخته/پیدا می‌شود،
   شناسه در wrangler.jsonc نوشته می‌شود و مهاجرت‌ها روی D1 واقعی اعمال می‌شوند.
   ========================================================================== */
function runWrangler(args) {
  return spawnSync('npx', ['wrangler', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: 180000,
    env: Object.assign({}, process.env, { CI: '1', WRANGLER_SEND_METRICS: 'false' })
  });
}

function extractUuid(text) {
  const m = String(text || '').match(UUID_RE);
  return m ? m[0] : '';
}

function extractJsonArray(text) {
  const s = String(text || '');
  const start = s.indexOf('[');
  const end = s.lastIndexOf(']');
  if (start === -1 || end <= start) return null;
  try { return JSON.parse(s.slice(start, end + 1)); } catch { return null; }
}

function ensureD1() {
  let cfg = fs.readFileSync(CFG_PATH, 'utf8');
  if (!cfg.includes(PLACEHOLDER)) return;

  const hasCloudCreds = !!(process.env.CLOUDFLARE_API_TOKEN || process.env.CLOUDFLARE_API_KEY || process.env.CLOUDFLARE_ACCOUNT_ID || process.env.WORKERS_CI);
  const isCi = !!(process.env.CI || hasCloudCreds);
  if (!isCi) {
    console.warn('⚠ هشدار: database_id در wrangler.jsonc هنوز مقدار جایگزین است. پیش از deploy دستور «npm run setup:d1» را اجرا کنید.');
    return;
  }

  console.log('ℹ database_id تنظیم نشده؛ تلاش برای ساخت/یافتن خودکار پایگاه داده D1 در کلادفلر…');
  let id = '';

  const list = runWrangler(['d1', 'list', '--json']);
  if (list.status === 0) {
    const dbs = extractJsonArray(list.stdout) || [];
    const found = dbs.find((d) => d && d.name === DB_NAME);
    if (found) id = found.uuid || found.database_id || '';
  } else {
    const msg = ((list.stdout || '') + '\n' + (list.stderr || '')).trim();
    console.warn('  دریافت فهرست D1 ممکن نبود؛ تلاش مستقیم برای ساخت:\n  ' + msg.split('\n').slice(-2).join(' '));
  }

  if (!id) {
    const created = runWrangler(['d1', 'create', DB_NAME, '--location', 'apac']);
    const out = (created.stdout || '') + '\n' + (created.stderr || '');
    id = extractUuid(out);
    if (id && created.status === 0) {
      console.log('  پایگاه داده D1 ساخته شد: ' + id);
    } else if (/already exists|exists/i.test(out)) {
      // پایگاه داده از قبل وجود دارد؛ شناسه را از info بگیر
      const info = runWrangler(['d1', 'info', DB_NAME, '--json']);
      id = extractUuid(info.stdout || '') || extractUuid(info.stderr || '');
    }
    if (!id) {
      console.warn('⚠ ساخت خودکار D1 ناموفق بود. روی سیستم خود «npx wrangler login» و سپس «npm run setup:d1» را اجرا کنید.\n' + out.slice(-400));
      return;
    }
  }

  cfg = cfg.replace(/("database_id"\s*:\s*")[^"]*(")/, '$1' + id + '$2');
  fs.writeFileSync(CFG_PATH, cfg, 'utf8');
  console.log('✔ database_id در wrangler.jsonc به‌روزرسانی شد: ' + id);

  const mig = runWrangler(['d1', 'migrations', 'apply', DB_NAME, '--remote', '--force']);
  const migOut = ((mig.stdout || '') + '\n' + (mig.stderr || '')).trim();
  if (mig.status === 0) {
    console.log('✔ مهاجرت‌های D1 روی پایگاه داده واقعی اعمال شد.');
  } else {
    console.warn('⚠ اعمال مهاجرت‌ها ناموفق بود؛ بعداً «npm run db:migrate:remote» را اجرا کنید.\n' + migOut.slice(-400));
  }
}

try { ensureD1(); } catch (err) {
  console.warn('⚠ بررسی خودکار D1 با خطا مواجه شد: ' + (err && err.message ? err.message : err));
}

const totalBytes = walk(OUT).reduce((sum, f) => sum + fs.statSync(f).size, 0);
console.log('✔ build کامل شد');
console.log('  خروجی: dist/public');
console.log('  فایل‌های HTML:', htmlFiles.length, '| دارایی‌های نسخه‌گذاری‌شده:', assets.length, '| ارجاع‌های به‌روزشده:', rewritten);
console.log('  حجم کل:', (totalBytes / 1024).toFixed(1), 'KB');
console.log('  نکته: worker در src/worker.js است و wrangler آن را جداگانه بسته‌بندی می‌کند.');
