/* ==========================================================================
   هویت برند — اعتبارسنجی تنظیمات رنگ/فونت/استایل پایه و تولید brand.css
   ========================================================================== */

export const FONT_LIBRARY = [
  { id: 'vazirmatn', label: 'وزیرمتن (Vazirmatn)', family: "'Vazirmatn'" },
  { id: 'sahel', label: 'ساحل (Sahel)', family: "'Sahel'" }
];

export const DEFAULT_BRAND = {
  colors: {
    accent: '#10b981', accentStrong: '#059669', accent2: '#d4af37',
    bgDark: '#080d12', surfaceDark: '#131d27', surface2Dark: '#192634', textDark: '#f1f5f9',
    bgLight: '#f4f7fa', surfaceLight: '#ffffff', surface2Light: '#eef3f8', textLight: '#0f172a'
  },
  typography: {
    fontBody: 'vazirmatn', fontHeading: 'vazirmatn', baseSize: 16, lineHeight: 1.85,
    headingWeight: 900, headingScale: 1, letterSpacing: 0
  },
  customFonts: [],
  style: { radius: 14, container: 1180 }
};

const COLOR_KEYS = ['accent', 'accentStrong', 'accent2', 'bgDark', 'surfaceDark', 'surface2Dark', 'textDark', 'bgLight', 'surfaceLight', 'surface2Light', 'textLight'];
const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const FONT_URL = /^(https?:\/\/[^\s"'<>]+|\/assets\/[^\s"'<>]+\.(woff2|woff|ttf))$/i;

function normalizeHex(v) {
  let s = String(v || '').trim();
  if (!HEX.test(s)) return '';
  if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  return s.toLowerCase();
}

function hexToRgb(hex) {
  const h = normalizeHex(hex) || '#000000';
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
}
function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v * t + B[i] * (1 - t)));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function clampNum(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitize(input) {
  let src = input;
  if (typeof src === 'string') { try { src = JSON.parse(src); } catch { src = {}; } }
  if (!src || typeof src !== 'object') src = {};
  const c = Object.assign({}, DEFAULT_BRAND.colors, src.colors && typeof src.colors === 'object' ? src.colors : {});
  const colors = {};
  for (const k of COLOR_KEYS) colors[k] = normalizeHex(c[k]) || DEFAULT_BRAND.colors[k];

  const customFonts = [];
  if (Array.isArray(src.customFonts)) {
    for (const f of src.customFonts.slice(0, 5)) {
      if (!f || typeof f !== 'object') continue;
      const id = String(f.id || '').trim().toLowerCase();
      const url = String(f.url || '').trim();
      if (!/^[a-z0-9-]{2,20}$/.test(id) || !FONT_URL.test(url)) continue;
      const boldUrl = String(f.boldUrl || '').trim();
      customFonts.push({
        id,
        label: String(f.label || id).trim().slice(0, 40) || id,
        url,
        boldUrl: FONT_URL.test(boldUrl) ? boldUrl : ''
      });
    }
  }

  const allowedFonts = FONT_LIBRARY.map((f) => f.id).concat(customFonts.map((f) => 'custom:' + f.id));
  const t = Object.assign({}, DEFAULT_BRAND.typography, src.typography && typeof src.typography === 'object' ? src.typography : {});
  const typography = {
    fontBody: allowedFonts.includes(t.fontBody) ? t.fontBody : 'vazirmatn',
    fontHeading: allowedFonts.includes(t.fontHeading) ? t.fontHeading : 'vazirmatn',
    baseSize: Math.round(clampNum(t.baseSize, 12, 22, 16)),
    lineHeight: Math.round(clampNum(t.lineHeight, 1.4, 2.4, 1.85) * 100) / 100,
    headingWeight: [600, 700, 800, 900].includes(Number(t.headingWeight)) ? Number(t.headingWeight) : 900,
    headingScale: Math.round(clampNum(t.headingScale, 0.8, 1.4, 1) * 100) / 100,
    letterSpacing: Math.round(clampNum(t.letterSpacing, -0.5, 2, 0) * 100) / 100
  };

  const st = Object.assign({}, DEFAULT_BRAND.style, src.style && typeof src.style === 'object' ? src.style : {});
  const style = {
    radius: Math.round(clampNum(st.radius, 0, 32, 14)),
    container: Math.round(clampNum(st.container, 960, 1440, 1180))
  };

  return { colors, typography, customFonts, style };
}

export function validateBrand(input) {
  const errors = {};
  let src = input;
  if (typeof src === 'string') { try { src = JSON.parse(src); } catch { src = null; } }
  if (!src || typeof src !== 'object' || Array.isArray(src)) {
    return { ok: false, errors: { brand: 'ساختار تنظیمات برند باید شیء JSON باشد.' }, value: DEFAULT_BRAND };
  }
  const c = src.colors && typeof src.colors === 'object' ? src.colors : {};
  for (const k of COLOR_KEYS) {
    if (c[k] != null && c[k] !== '' && !normalizeHex(c[k])) errors['color_' + k] = 'کد رنگ «' + k + '» معتبر نیست (مثل #10b981).';
  }
  if (Array.isArray(src.customFonts)) {
    if (src.customFonts.length > 5) errors.customFonts = 'حداکثر ۵ فونت سفارشی مجاز است.';
    src.customFonts.forEach((f, i) => {
      if (!f || typeof f !== 'object') return;
      if (f.url && !FONT_URL.test(String(f.url).trim())) errors['font_' + i] = 'آدرس فونت شماره ' + (i + 1) + ' باید با https:// یا /assets/ و پسوند woff2/woff/ttf باشد.';
      if (f.id && !/^[a-z0-9-]{2,20}$/.test(String(f.id).trim().toLowerCase())) errors['fontId_' + i] = 'شناسه فونت شماره ' + (i + 1) + ' فقط حروف کوچک انگلیسی، عدد و خط تیره.';
    });
  }
  const value = sanitize(src);
  return { ok: Object.keys(errors).length === 0, errors, value };
}

function fontStack(id, customFonts) {
  if (String(id).startsWith('custom:')) {
    const cid = String(id).slice(7);
    const f = customFonts.find((x) => x.id === cid);
    if (f) return "'CF-" + cid + "', 'Vazirmatn', Tahoma, system-ui, sans-serif";
  }
  const builtin = FONT_LIBRARY.find((f) => f.id === id);
  if (builtin) return builtin.family + ", 'Vazirmatn', 'Segoe UI', Tahoma, system-ui, sans-serif";
  return "'Vazirmatn', 'Segoe UI', Tahoma, system-ui, sans-serif";
}

export function brandCss(input) {
  const b = sanitize(input);
  const c = b.colors;
  const t = b.typography;
  const s = b.style;
  const lines = [];
  lines.push('/* brand.css — به‌صورت خودکار از تنظیمات هویت برند تولید می‌شود */');

  for (const f of b.customFonts) {
    lines.push("@font-face{font-family:'CF-" + f.id + "';src:url('" + f.url + "') format('woff2');font-weight:400;font-style:normal;font-display:swap}");
    if (f.boldUrl) lines.push("@font-face{font-family:'CF-" + f.id + "';src:url('" + f.boldUrl + "') format('woff2');font-weight:700;font-style:normal;font-display:swap}");
  }

  const sc = t.headingScale;
  lines.push(':root{');
  lines.push('  --font-sans: ' + fontStack(t.fontBody, b.customFonts) + ';');
  lines.push('  --font-heading: ' + fontStack(t.fontHeading, b.customFonts) + ';');
  lines.push('  --fs-base: ' + t.baseSize + 'px;');
  lines.push('  --lh-base: ' + t.lineHeight + ';');
  lines.push('  --fs-xl: calc(1.6rem * ' + sc + ');');
  lines.push('  --fs-2xl: calc(2.1rem * ' + sc + ');');
  lines.push('  --fs-3xl: calc(clamp(2rem, 4.4vw, 3.35rem) * ' + sc + ');');
  lines.push('  --heading-weight: ' + t.headingWeight + ';');
  lines.push('  --heading-tracking: ' + t.letterSpacing + 'px;');
  lines.push('  --radius-sm: ' + Math.max(0, s.radius - 4) + 'px;');
  lines.push('  --radius-md: ' + s.radius + 'px;');
  lines.push('  --radius-lg: ' + (s.radius + 6) + 'px;');
  lines.push('  --radius-xl: ' + (s.radius + 14) + 'px;');
  lines.push('  --container: ' + s.container + 'px;');
  lines.push('}');

  // تم تاریک
  lines.push(":root,[data-theme='dark']{");
  lines.push('  --accent: ' + c.accent + ';');
  lines.push('  --accent-strong: ' + c.accentStrong + ';');
  lines.push('  --accent-2: ' + c.accent2 + ';');
  lines.push('  --accent-soft: ' + rgba(c.accent, 0.14) + ';');
  lines.push('  --accent-glow: ' + rgba(c.accent, 0.3) + ';');
  lines.push('  --accent-contrast: ' + (luminance(c.accent) > 0.55 ? '#0b1220' : '#ffffff') + ';');
  lines.push('  --bg: ' + c.bgDark + ';');
  lines.push('  --bg-elevated: ' + mix(c.surfaceDark, c.bgDark, 0.55) + ';');
  lines.push('  --surface: ' + c.surfaceDark + ';');
  lines.push('  --surface-2: ' + c.surface2Dark + ';');
  lines.push('  --surface-3: ' + mix(c.surface2Dark, c.textDark, 0.1) + ';');
  lines.push('  --glass: ' + rgba(c.surfaceDark, 0.82) + ';');
  lines.push('  --text: ' + c.textDark + ';');
  lines.push('  --text-muted: ' + mix(c.textDark, c.bgDark, 0.64) + ';');
  lines.push('  --text-soft: ' + mix(c.textDark, c.bgDark, 0.46) + ';');
  lines.push('  --input-bg: ' + mix(c.surfaceDark, c.bgDark, 0.55) + ';');
  lines.push('}');

  // تم روشن
  lines.push("[data-theme='light']{");
  lines.push('  --bg: ' + c.bgLight + ';');
  lines.push('  --bg-elevated: ' + c.surfaceLight + ';');
  lines.push('  --surface: ' + c.surfaceLight + ';');
  lines.push('  --surface-2: ' + c.surface2Light + ';');
  lines.push('  --surface-3: ' + mix(c.surface2Light, c.textLight, 0.08) + ';');
  lines.push('  --glass: ' + rgba(c.surfaceLight, 0.88) + ';');
  lines.push('  --text: ' + c.textLight + ';');
  lines.push('  --text-muted: ' + mix(c.textLight, c.bgLight, 0.64) + ';');
  lines.push('  --text-soft: ' + mix(c.textLight, c.bgLight, 0.46) + ';');
  lines.push('  --input-bg: ' + c.surfaceLight + ';');
  lines.push('}');

  // قواعد پایه تایپوگرافی و استایل
  lines.push('body{font-family:var(--font-sans);font-size:var(--fs-base);line-height:var(--lh-base)}');
  lines.push('h1,h2,h3,h4,h5,h6,.section-title,.hero-title,.page-hero h1,.price-value,.profile-name h2,.article-header h1,.blk-heading{font-family:var(--font-heading,var(--font-sans));font-weight:var(--heading-weight,900);letter-spacing:var(--heading-tracking,0)}');
  lines.push('.btn-primary{color:' + (luminance(c.accent) > 0.6 ? '#0b1220' : '#ffffff') + '}');
  return lines.join('\n') + '\n';
}
