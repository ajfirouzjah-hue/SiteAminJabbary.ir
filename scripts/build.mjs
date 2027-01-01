#!/usr/bin/env node
/* ساخت خروجی انتشار: کپی public به dist/public و نسخه‌گذاری دارایی‌های CSS/JS در HTML */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'public');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(DIST, 'public');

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

// هشدار زودهنگام اگر شناسه D1 هنوز جایگزین نشده باشد
const wranglerCfg = fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8');
if (wranglerCfg.includes('00000000-0000-0000-0000-000000000000')) {
  console.warn('⚠ هشدار: database_id در wrangler.jsonc هنوز مقدار جایگزین است. پیش از deploy دستور «npm run setup:d1» را اجرا کنید.');
}

const totalBytes = walk(OUT).reduce((sum, f) => sum + fs.statSync(f).size, 0);
console.log('✔ build کامل شد');
console.log('  خروجی: dist/public');
console.log('  فایل‌های HTML:', htmlFiles.length, '| دارایی‌های نسخه‌گذاری‌شده:', assets.length, '| ارجاع‌های به‌روزشده:', rewritten);
console.log('  حجم کل:', (totalBytes / 1024).toFixed(1), 'KB');
console.log('  نکته: worker در src/worker.js است و wrangler آن را جداگانه بسته‌بندی می‌کند.');
