#!/usr/bin/env node
/* پاک‌کردن پایگاه داده محلی توسعه (اجرای بعدی dev دوباره مهاجرت‌ها را اعمال می‌کند) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, '.dev-data');

if (fs.existsSync(DATA_DIR)) {
  for (const file of fs.readdirSync(DATA_DIR)) {
    if (file.startsWith('local.sqlite')) fs.rmSync(path.join(DATA_DIR, file), { force: true });
  }
  console.log('✔ پایگاه داده محلی پاک شد. با اجرای بعدی npm run dev، مهاجرت‌ها و محتوای اولیه دوباره ساخته می‌شوند.');
} else {
  console.log('پایگاه داده محلی وجود ندارد.');
}
