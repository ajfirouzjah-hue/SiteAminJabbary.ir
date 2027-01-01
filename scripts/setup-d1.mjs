#!/usr/bin/env node
/* ==========================================================================
   ساخت پایگاه داده D1 و تنظیم خودکار database_id در wrangler.jsonc
   پیش‌نیاز: یک‌بار «npx wrangler login» را اجرا کرده باشید.
   استفاده: npm run setup:d1
   ========================================================================== */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CFG = path.join(ROOT, 'wrangler.jsonc');
const DB_NAME = 'amin-site-db';
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function wrangler(args) {
  return spawnSync('npx', ['wrangler', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    env: Object.assign({}, process.env, { CI: '1' })
  });
}

function fail(message) {
  console.error('\n✘ ' + message);
  process.exit(1);
}

console.log('▶ بررسی حساب کلادفلر و پایگاه داده‌های D1…');
const list = wrangler(['d1', 'list', '--json']);
if (list.status !== 0) {
  const out = ((list.stdout || '') + '\n' + (list.stderr || '')).trim();
  if (/not authenticated|CLOUDFLARE_API_TOKEN|login/i.test(out)) {
    fail('ابتدا در ترمینال دستور «npx wrangler login» را اجرا کنید و دوباره npm run setup:d1 را بزنید.');
  }
  fail('دریافت فهرست D1 ناموفق بود:\n' + out.slice(-800));
}

let databaseId = '';
try {
  const parsed = JSON.parse(list.stdout);
  const found = (Array.isArray(parsed) ? parsed : []).find((d) => d.name === DB_NAME);
  if (found) databaseId = found.uuid || found.database_id || '';
} catch { /* خروجی JSON نبود؛ ادامه با ساخت */ }

if (databaseId) {
  console.log('  پایگاه داده «' + DB_NAME + '» از قبل وجود دارد: ' + databaseId);
} else {
  console.log('  ساخت پایگاه داده «' + DB_NAME + '» در منطقه آسیا-اقیانوسیه…');
  const created = wrangler(['d1', 'create', DB_NAME, '--location', 'apac']);
  const text = (created.stdout || '') + '\n' + (created.stderr || '');
  const m = text.match(UUID_RE);
  if (created.status !== 0 || !m) {
    fail('ساخت پایگاه داده ناموفق بود:\n' + text.slice(-800));
  }
  databaseId = m[0];
  console.log('  ساخته شد: ' + databaseId);
}

const before = fs.readFileSync(CFG, 'utf8');
const after = before.replace(/("database_id"\s*:\s*")[^"]*(")/, '$1' + databaseId + '$2');
if (after === before && !before.includes(databaseId)) {
  fail('الگوی database_id در wrangler.jsonc پیدا نشد؛ لطفاً مقدار را دستی قرار دهید: ' + databaseId);
}
if (after !== before) {
  fs.writeFileSync(CFG, after, 'utf8');
  console.log('✔ database_id در wrangler.jsonc به‌روزرسانی شد.');
} else {
  console.log('✔ database_id از قبل درست است.');
}

console.log('\nمراحل بعدی:');
console.log('  1) npm run db:migrate:remote      (ساخت جدول‌ها و محتوای اولیه روی D1 واقعی)');
console.log('  2) npm run hash-password -- "رمز-قوی"  و سپس: npx wrangler secret put ADMIN_PASSWORD_HASH');
console.log('  3) تغییرات wrangler.jsonc را commit و push کنید تا بیلد کلادفلر موفق شود.');
