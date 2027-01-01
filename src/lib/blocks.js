/* ==========================================================================
   موتور محتوای بلوکی — اعتبارسنجی، رندر امن HTML و متن ساده برای جستجو
   انواع بلوک: heading, paragraph, list, image, table, link, video, audio,
               quote, code, divider, cta, file
   ========================================================================== */

export const BLOCK_TYPES = ['heading', 'paragraph', 'list', 'image', 'table', 'link', 'video', 'audio', 'quote', 'code', 'divider', 'cta', 'file'];
export const MAX_BLOCKS = 100;

export function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clean(value, max = 2000) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, max);
}

function cleanLine(value, max = 300) {
  return clean(value, max).replace(/\s+/g, ' ');
}

export function safeUrl(url, { allowMailto = false, allowHash = true } = {}) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (/^https?:\/\/[^\s"'<>]+$/i.test(u)) return u;
  if (allowMailto && /^mailto:[^\s"'<>]+$/i.test(u)) return u;
  if (/^\/(?!\/)[^\s"'<>]*$/.test(u)) return u;
  if (allowHash && /^#[A-Za-z0-9_-]+$/.test(u)) return u;
  return '';
}

/* Markdown درون‌خطی محدود: **بولد**، *ایتالیک*، `کد`، ~~خط‌خورده~~، [لینک](آدرس) */
export function inline(text) {
  let s = esc(text);
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (m, code) => { codes.push(code); return '\u0000C' + (codes.length - 1) + '\u0000'; });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
    const u = safeUrl(url.replace(/&amp;/g, '&'), { allowMailto: true });
    if (!u) return label;
    const external = /^https?:\/\//i.test(u);
    return '<a href="' + esc(u) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + label + '</a>';
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  s = s.replace(/\u0000C(\d+)\u0000/g, (m, i) => '<code>' + codes[Number(i)] + '</code>');
  return s;
}

/* ---------- اعتبارسنجی و نرمال‌سازی ---------- */
export function validateBlocks(input) {
  if (input == null) return { ok: true, value: [] };
  if (!Array.isArray(input)) return { ok: false, error: 'ساختار بلوک‌ها باید آرایه باشد.' };
  if (input.length > MAX_BLOCKS) return { ok: false, error: 'تعداد بلوک‌ها بیش از حد مجاز (' + MAX_BLOCKS + ') است.' };
  const out = [];

  for (let i = 0; i < input.length; i++) {
    const raw = input[i];
    const n = i + 1;
    if (!raw || typeof raw !== 'object' || !BLOCK_TYPES.includes(raw.type)) {
      return { ok: false, error: 'بلوک شماره ' + n + ': نوع بلوک نامعتبر است.' };
    }
    const t = raw.type;

    if (t === 'heading') {
      const level = Math.min(4, Math.max(2, Number(raw.level) || 2));
      const text = cleanLine(raw.text, 200);
      if (!text) return { ok: false, error: 'بلوک شماره ' + n + ': متن تیتر خالی است.' };
      out.push({ type: 'heading', level, text });
    } else if (t === 'paragraph') {
      const text = clean(raw.text, 5000);
      if (!text) return { ok: false, error: 'بلوک شماره ' + n + ': متن پاراگراف خالی است.' };
      out.push({ type: 'paragraph', text });
    } else if (t === 'list') {
      const items = (Array.isArray(raw.items) ? raw.items : []).map((x) => cleanLine(x, 500)).filter(Boolean).slice(0, 30);
      if (!items.length) return { ok: false, error: 'بلوک شماره ' + n + ': حداقل یک مورد برای لیست وارد کنید.' };
      out.push({ type: 'list', ordered: !!raw.ordered, items });
    } else if (t === 'image') {
      const src = safeUrl(raw.src, { allowHash: false });
      if (!src) return { ok: false, error: 'بلوک شماره ' + n + ': آدرس تصویر باید با https:// یا / شروع شود.' };
      out.push({ type: 'image', src, alt: cleanLine(raw.alt, 200), caption: cleanLine(raw.caption, 300) });
    } else if (t === 'table') {
      const headers = (Array.isArray(raw.headers) ? raw.headers : []).map((x) => cleanLine(x, 120)).slice(0, 8);
      const rows = (Array.isArray(raw.rows) ? raw.rows : []).slice(0, 40).map((row) => (Array.isArray(row) ? row : []).slice(0, 8).map((cell) => cleanLine(cell, 300)));
      const cols = Math.max(headers.length, ...rows.map((r) => r.length), 0);
      if (!cols || !rows.length) return { ok: false, error: 'بلوک شماره ' + n + ': جدول باید حداقل یک سطر و یک ستون داشته باشد.' };
      const normHeaders = Array.from({ length: cols }, (_, c) => headers[c] || ('ستون ' + (c + 1)));
      const normRows = rows.map((r) => Array.from({ length: cols }, (_, c) => r[c] || ''));
      out.push({ type: 'table', caption: cleanLine(raw.caption, 300), headers: normHeaders, rows: normRows });
    } else if (t === 'link') {
      const href = safeUrl(raw.href, { allowMailto: true });
      const label = cleanLine(raw.label, 160);
      if (!href) return { ok: false, error: 'بلوک شماره ' + n + ': آدرس لینک نامعتبر است.' };
      if (!label) return { ok: false, error: 'بلوک شماره ' + n + ': عنوان لینک خالی است.' };
      out.push({ type: 'link', label, href, description: cleanLine(raw.description, 300), style: raw.style === 'button' ? 'button' : 'card' });
    } else if (t === 'video') {
      const src = safeUrl(raw.src, { allowHash: false });
      if (!src) return { ok: false, error: 'بلوک شماره ' + n + ': آدرس ویدئو باید با https:// یا / شروع شود (فایل mp4/webm).' };
      const poster = raw.poster ? safeUrl(raw.poster, { allowHash: false }) : '';
      out.push({ type: 'video', src, poster, caption: cleanLine(raw.caption, 300) });
    } else if (t === 'audio') {
      const src = safeUrl(raw.src, { allowHash: false });
      if (!src) return { ok: false, error: 'بلوک شماره ' + n + ': آدرس فایل صوتی باید با https:// یا / شروع شود (mp3/ogg/wav).' };
      out.push({ type: 'audio', src, title: cleanLine(raw.title, 160), caption: cleanLine(raw.caption, 300) });
    } else if (t === 'quote') {
      const text = clean(raw.text, 1500);
      if (!text) return { ok: false, error: 'بلوک شماره ' + n + ': متن نقل‌قول خالی است.' };
      out.push({ type: 'quote', text, cite: cleanLine(raw.cite, 160) });
    } else if (t === 'code') {
      const code = clean(raw.code, 8000);
      if (!code) return { ok: false, error: 'بلوک شماره ' + n + ': متن کد خالی است.' };
      const language = /^[a-zA-Z0-9+#-]{0,20}$/.test(String(raw.language || '')) ? String(raw.language || '') : '';
      out.push({ type: 'code', language, code });
    } else if (t === 'divider') {
      out.push({ type: 'divider' });
    } else if (t === 'cta') {
      const title = cleanLine(raw.title, 160);
      const buttonLabel = cleanLine(raw.buttonLabel, 60);
      const buttonHref = safeUrl(raw.buttonHref, { allowMailto: true }) || '/order';
      if (!title) return { ok: false, error: 'بلوک شماره ' + n + ': عنوان کادر دعوت به اقدام خالی است.' };
      out.push({ type: 'cta', title, text: cleanLine(raw.text, 400), buttonLabel: buttonLabel || 'ثبت سفارش', buttonHref });
    } else if (t === 'file') {
      const href = safeUrl(raw.href, { allowHash: false });
      const label = cleanLine(raw.label, 160);
      if (!href) return { ok: false, error: 'بلوک شماره ' + n + ': آدرس فایل نامعتبر است.' };
      out.push({ type: 'file', href, label: label || 'دریافت فایل', description: cleanLine(raw.description, 300) });
    }
  }
  return { ok: true, value: out };
}

/* ---------- رندر HTML امن ---------- */
export function renderBlocks(blocks) {
  if (!Array.isArray(blocks) || !blocks.length) return '';
  const out = [];

  for (const b of blocks) {
    if (!b || typeof b !== 'object') continue;
    switch (b.type) {
      case 'heading': {
        const lv = Math.min(4, Math.max(2, Number(b.level) || 2));
        out.push('<h' + lv + ' class="blk-heading">' + esc(b.text || '') + '</h' + lv + '>');
        break;
      }
      case 'paragraph':
        out.push('<p class="blk-p">' + inline(b.text || '') + '</p>');
        break;
      case 'list': {
        const tag = b.ordered ? 'ol' : 'ul';
        const items = (b.items || []).map((it) => '<li>' + inline(it) + '</li>').join('');
        out.push('<' + tag + ' class="blk-list">' + items + '</' + tag + '>');
        break;
      }
      case 'image': {
        const src = safeUrl(b.src, { allowHash: false });
        if (!src) break;
        out.push('<figure class="blk-figure"><img src="' + esc(src) + '" alt="' + esc(b.alt || '') + '" loading="lazy" decoding="async" />' +
          (b.caption ? '<figcaption>' + esc(b.caption) + '</figcaption>' : '') + '</figure>');
        break;
      }
      case 'table': {
        const headers = (b.headers || []).map((h) => '<th scope="col">' + esc(h) + '</th>').join('');
        const rows = (b.rows || []).map((r) => '<tr>' + r.map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('');
        out.push('<div class="blk-table-wrap"><table class="blk-table">' +
          (b.caption ? '<caption>' + esc(b.caption) + '</caption>' : '') +
          '<thead><tr>' + headers + '</tr></thead><tbody>' + rows + '</tbody></table></div>');
        break;
      }
      case 'link': {
        const href = safeUrl(b.href, { allowMailto: true });
        if (!href) break;
        const external = /^https?:\/\//i.test(href);
        const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
        if (b.style === 'button') {
          out.push('<p class="blk-link-btn"><a class="btn btn-primary" href="' + esc(href) + '"' + attrs + '>' + esc(b.label || '') + '</a></p>');
        } else {
          out.push('<a class="blk-link-card" href="' + esc(href) + '"' + attrs + '>' +
            '<span class="blk-link-body"><strong>' + esc(b.label || '') + '</strong>' +
            (b.description ? '<span>' + esc(b.description) + '</span>' : '') + '</span>' +
            '<span class="blk-link-arrow" aria-hidden="true">←</span></a>');
        }
        break;
      }
      case 'video': {
        const src = safeUrl(b.src, { allowHash: false });
        if (!src) break;
        const poster = b.poster ? safeUrl(b.poster, { allowHash: false }) : '';
        out.push('<figure class="blk-video"><video controls preload="metadata" playsinline' + (poster ? ' poster="' + esc(poster) + '"' : '') + ' src="' + esc(src) + '">' +
          'مرورگر شما از پخش ویدئو پشتیبانی نمی‌کند. <a href="' + esc(src) + '">دریافت ویدئو</a></video>' +
          (b.caption ? '<figcaption>' + esc(b.caption) + '</figcaption>' : '') + '</figure>');
        break;
      }
      case 'audio': {
        const src = safeUrl(b.src, { allowHash: false });
        if (!src) break;
        out.push('<figure class="blk-audio">' +
          (b.title ? '<div class="blk-audio-title"><span aria-hidden="true">♪</span> ' + esc(b.title) + '</div>' : '') +
          '<audio controls preload="metadata" src="' + esc(src) + '">مرورگر شما از پخش صدا پشتیبانی نمی‌کند. <a href="' + esc(src) + '">دریافت فایل صوتی</a></audio>' +
          (b.caption ? '<figcaption>' + esc(b.caption) + '</figcaption>' : '') + '</figure>');
        break;
      }
      case 'quote':
        out.push('<blockquote class="blk-quote"><p>' + inline(b.text || '') + '</p>' + (b.cite ? '<cite>' + esc(b.cite) + '</cite>' : '') + '</blockquote>');
        break;
      case 'code':
        out.push('<pre class="blk-code"><code' + (b.language ? ' class="lang-' + esc(b.language) + '"' : '') + '>' + esc(b.code || '') + '</code></pre>');
        break;
      case 'divider':
        out.push('<hr class="blk-divider" />');
        break;
      case 'cta': {
        const href = safeUrl(b.buttonHref, { allowMailto: true }) || '/order';
        const external = /^https?:\/\//i.test(href);
        out.push('<div class="blk-cta"><div class="blk-cta-text"><strong>' + esc(b.title || '') + '</strong>' +
          (b.text ? '<span>' + esc(b.text) + '</span>' : '') + '</div>' +
          '<a class="btn btn-primary" href="' + esc(href) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(b.buttonLabel || 'ثبت سفارش') + '</a></div>');
        break;
      }
      case 'file': {
        const href = safeUrl(b.href, { allowHash: false });
        if (!href) break;
        out.push('<a class="blk-file" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" download>' +
          '<span class="blk-file-icon" aria-hidden="true">↓</span>' +
          '<span class="blk-file-body"><strong>' + esc(b.label || 'دریافت فایل') + '</strong>' +
          (b.description ? '<span>' + esc(b.description) + '</span>' : '') + '</span></a>');
        break;
      }
      default:
        break;
    }
  }
  return out.join('\n');
}

/* متن ساده برای جستجو و زمان مطالعه */
export function blocksToPlain(blocks) {
  if (!Array.isArray(blocks)) return '';
  const parts = [];
  for (const b of blocks) {
    if (!b || typeof b !== 'object') continue;
    if (b.type === 'heading' || b.type === 'paragraph' || b.type === 'quote') parts.push(b.text || '');
    else if (b.type === 'list') parts.push((b.items || []).join(' '));
    else if (b.type === 'table') parts.push([(b.headers || []).join(' ')].concat((b.rows || []).map((r) => r.join(' '))).join(' '));
    else if (b.type === 'cta') parts.push([b.title, b.text, b.buttonLabel].filter(Boolean).join(' '));
    else if (b.type === 'link' || b.type === 'file') parts.push([b.label, b.description].filter(Boolean).join(' '));
    else if (b.type === 'image' || b.type === 'video' || b.type === 'audio') parts.push([b.caption, b.alt, b.title].filter(Boolean).join(' '));
  }
  return parts.join(' ').replace(/[*_`~#>\[\]()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60000);
}
