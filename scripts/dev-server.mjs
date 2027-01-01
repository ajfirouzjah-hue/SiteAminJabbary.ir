#!/usr/bin/env node
/* سرور توسعه محلی — همان Worker کلادفلر را روی Node با شبیه‌ساز D1 و فایل‌های استاتیک اجرا می‌کند */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { handle } from '../src/worker.js';
import { hashPassword } from '../src/lib/password.js';
import { createD1, applyMigrations } from './d1-shim.mjs';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(__filename), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const MIGRATIONS_DIR = path.join(ROOT, 'migrations');
const DATA_DIR = path.join(ROOT, '.dev-data');
const DB_FILE = path.join(DATA_DIR, 'local.sqlite');
const VARS_FILE = path.join(ROOT, '.dev.vars');

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

function parseVars(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    out[trimmed.slice(0, idx).trim()] = val;
  }
  return out;
}

function randomPassword(len = 16) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function loadOrCreateVars() {
  if (fs.existsSync(VARS_FILE)) return parseVars(fs.readFileSync(VARS_FILE, 'utf8'));
  // هیچ رمز پیش‌فرض ثابتی در کد نیست؛ در اولین اجرا یک رمز تصادفی محلی ساخته می‌شود
  const generated = randomPassword();
  const content = [
    '# متغیرهای محیط توسعه محلی — این فایل در git نیست',
    'ADMIN_USERNAME=admin',
    'ADMIN_DISPLAY=مدیر سایت',
    'ADMIN_PASSWORD=' + generated,
    ''
  ].join('\n');
  fs.writeFileSync(VARS_FILE, content, { encoding: 'utf8', mode: 0o600 });
  console.log('[dev] فایل .dev.vars ساخته شد. نام کاربری: admin | رمز محلی: ' + generated);
  return parseVars(content);
}

/* شبیه‌ساز ASSETS کلادفلر روی پوشه public */
function createAssets() {
  const base = fs.realpathSync(PUBLIC_DIR);
  return {
    async fetch(request) {
      const url = new URL(request.url);
      let pathname;
      try { pathname = decodeURIComponent(url.pathname); } catch { return new Response('Bad path', { status: 400 }); }
      if (pathname.includes('\0') || pathname.includes('\\')) return new Response('Bad path', { status: 400 });

      let rel = pathname === '/' ? '/index.html' : pathname;
      if (rel.endsWith('/')) rel += 'index.html';
      if (!path.extname(rel)) rel += '.html';

      const segments = rel.split('/').filter(Boolean);
      if (segments.some((s) => s.startsWith('.'))) return new Response('Not found', { status: 404 });
      const filePath = path.resolve(base, '.' + path.sep + segments.join(path.sep));
      if (!filePath.startsWith(base + path.sep)) return new Response('Forbidden', { status: 403 });

      let stat;
      try { stat = fs.statSync(filePath); } catch { return new Response('Not found', { status: 404 }); }
      if (!stat.isFile()) return new Response('Not found', { status: 404 });

      const ext = path.extname(filePath).toLowerCase();
      const isCode = ext === '.html' || ext === '.css' || ext === '.js';
      const headers = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': String(stat.size),
        'Cache-Control': isCode ? 'no-cache' : 'public, max-age=86400',
        'Last-Modified': stat.mtime.toUTCString()
      };
      if (request.method === 'HEAD') return new Response(null, { status: 200, headers });
      const body = fs.readFileSync(filePath);
      return new Response(body, { status: 200, headers });
    }
  };
}

const vars = loadOrCreateVars();
if (!vars.ADMIN_PASSWORD_HASH) {
  if (!vars.ADMIN_PASSWORD) throw new Error('در .dev.vars مقدار ADMIN_PASSWORD یا ADMIN_PASSWORD_HASH لازم است.');
  vars.ADMIN_PASSWORD_HASH = await hashPassword(vars.ADMIN_PASSWORD);
}

fs.mkdirSync(DATA_DIR, { recursive: true });
const d1 = createD1(DB_FILE);
const applied = applyMigrations(d1, MIGRATIONS_DIR);
if (applied.length) console.log('[dev] مهاجرت‌های اعمال‌شده:', applied.join(', '));

const env = {
  DB: d1,
  ASSETS: createAssets(),
  ADMIN_USERNAME: vars.ADMIN_USERNAME || 'admin',
  ADMIN_PASSWORD_HASH: vars.ADMIN_PASSWORD_HASH,
  ADMIN_DISPLAY: vars.ADMIN_DISPLAY || 'مدیر سایت'
};

const server = http.createServer(async (req, res) => {
  try {
    const url = 'http://' + (req.headers.host || '127.0.0.1:' + PORT) + req.url;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
      else headers.set(k, v);
    }
    let body = undefined;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1024 * 1024) { res.writeHead(413); res.end('Payload too large'); return; }
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks);
    }
    const request = new Request(url, { method: req.method, headers, body });
    const response = await handle(request, env);
    const outHeaders = {};
    response.headers.forEach((value, key) => { outHeaders[key] = value; });
    res.writeHead(response.status, outHeaders);
    const buf = Buffer.from(await response.arrayBuffer());
    res.end(buf);
  } catch (err) {
    console.error('[dev] server error:', err);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal error');
  }
});

server.listen(PORT, HOST, () => {
  const base = 'http://' + (HOST === '0.0.0.0' ? 'localhost' : HOST) + ':' + PORT;
  console.log('──────────────────────────────────────────────────────────');
  console.log('  سایت (توسعه محلی): ' + base);
  console.log('  مدیریت محتوا:      ' + base + '/admin');
  console.log('  سرنخ‌ها و فروش:     ' + base + '/crm');
  console.log('  ورود:              ' + base + '/login');
  console.log('  نام کاربری:        ' + (vars.ADMIN_USERNAME || 'admin'));
  console.log('  رمز عبور:          ' + (vars.ADMIN_PASSWORD ? 'مقدار ADMIN_PASSWORD در .dev.vars' : 'هش‌شده در .dev.vars'));
  console.log('  پایگاه داده محلی:  ' + DB_FILE);
  console.log('──────────────────────────────────────────────────────────');
});
