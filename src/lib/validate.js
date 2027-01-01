/* اعتبارسنجی و پاک‌سازی ورودی‌ها در سمت سرور — منبع حقیقت برای همه APIها */
import { validateBlocks } from './blocks.js';
import { validateBrand } from './brand.js';

export const TRACK_TYPES = ['page_view', 'section_view', 'section_dwell', 'project_view', 'project_filter', 'cta_click', 'contact_submit', 'member_signup', 'order_submit', 'article_view', 'service_view'];
export const MSG_STATUS = ['new', 'read', 'replied', 'archived'];
export const MEMBER_STATUS = ['active', 'unsubscribed'];
export const LEAD_STATUS = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'];
export const LEAD_SOURCES = ['order', 'contact', 'newsletter', 'referral', 'manual', 'other'];
export const ORDER_STATUS = ['new', 'reviewing', 'quoted', 'accepted', 'in_progress', 'delivered', 'rejected'];
export const ORDER_PRIORITY = ['low', 'normal', 'high'];
export const SALE_STATUS = ['paid', 'pending'];
export const ARTICLE_STATUS = ['draft', 'published'];
export const SETTINGS_KEYS = ['site', 'hero', 'about', 'skills', 'software', 'process', 'form', 'categories', 'articleCategories', 'seo', 'brand'];

const PATTERNS = {
  mobile: /^(\+98|0098|98|0)?9\d{9}$/,
  email: /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
  handle: /^@?[A-Za-z0-9_.]{3,32}$/,
  name: /^[\u0600-\u06FFA-Za-z\s\u200c.'-]{2,60}$/,
  slug: /^[a-z0-9\u0600-\u06FF][a-z0-9\u0600-\u06FF-]{1,79}$/,
  icon: /^[a-z0-9-]{1,24}$/,
  color: /^(linear-gradient\([^;{}<>"']+\)|#[0-9a-fA-F]{3,8})$/
};

export function cleanText(value, max = 200) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/* متن چندخطی: خطوط را حفظ می‌کند ولی کاراکترهای کنترلی را حذف می‌کند */
export function cleanMultiline(value, max = 20000) {
  return String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, max);
}

export function normalizeDigits(value) {
  return String(value == null ? '' : value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function isEmail(v) {
  const s = String(v || '').trim();
  return s.length >= 6 && s.length <= 120 && PATTERNS.email.test(s);
}
export function isMobile(v) {
  return PATTERNS.mobile.test(normalizeDigits(v).replace(/[\s-]/g, ''));
}
export function isName(v) {
  const s = cleanText(v, 60);
  return s.length >= 2 && PATTERNS.name.test(s);
}
export function isContact(v) {
  const s = cleanText(v, 80);
  if (!s) return false;
  return isEmail(s) || isMobile(s) || PATTERNS.handle.test(s);
}
export function isSafeUrl(v) {
  const s = cleanText(v, 400);
  return s === '' || /^https?:\/\/[^\s"'<>]+$/i.test(s) || /^\/[^\s"'<>]*$/.test(s);
}

export function slugify(input) {
  let s = cleanText(input, 100).toLowerCase();
  s = s.replace(/[^\u0600-\u06FFa-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return s.slice(0, 80);
}

export function toBool(v) {
  return v === true || v === 1 || v === '1' || v === 'true' || v === 'on';
}

export function toInt(v, fallback = 0, min = 0, max = 1e12) {
  const n = Number(normalizeDigits(String(v == null ? '' : v)).replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(Math.round(n), max));
}

function oneOf(v, list, fallback) {
  const s = cleanText(v, 40);
  return list.includes(s) ? s : fallback;
}

function toStringArray(v, maxItems = 30, maxLen = 80) {
  if (!Array.isArray(v)) return [];
  return v.map((x) => cleanText(x, maxLen)).filter(Boolean).slice(0, maxItems);
}

function toIsoOrNow(v) {
  if (!v) return new Date().toISOString();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function result(errors, value) {
  const ok = Object.keys(errors).length === 0;
  return { ok, errors, value };
}

/* ---------- فرم‌های عمومی ---------- */
export function validateContact(body) {
  const errors = {};
  const value = {
    name: cleanText(body.name, 60),
    contact: cleanText(body.contact, 80),
    subject: cleanText(body.subject, 100) || 'پیام از فرم تماس',
    message: cleanMultiline(body.message, 2000),
    visitorId: cleanText(body.visitorId, 64)
  };
  if (!isName(value.name)) errors.name = 'نام و نام خانوادگی معتبر نیست.';
  if (!isContact(value.contact)) errors.contact = 'شماره موبایل، ایمیل یا آیدی معتبر وارد کنید.';
  if (value.message.length < 10) errors.message = 'متن پیام باید حداقل ۱۰ کاراکتر باشد.';
  if (body.consent !== true) errors.consent = 'تأیید ذخیره اطلاعات الزامی است.';
  return result(errors, value);
}

export function validateMember(body) {
  const errors = {};
  const email = cleanText(body.email, 120).toLowerCase();
  const value = {
    name: cleanText(body.name, 60),
    email,
    interest: /^[a-z0-9_-]{2,24}$/.test(String(body.interest || '')) ? String(body.interest) : 'all',
    source: oneOf(body.source, ['newsletter', 'login_page', 'manual', 'other'], 'newsletter'),
    status: 'active',
    visitorId: cleanText(body.visitorId, 64)
  };
  if (!isName(value.name)) errors.name = 'نام معتبر نیست.';
  if (!isEmail(email)) errors.email = 'ایمیل معتبر نیست.';
  if (body.consent !== true && value.source !== 'manual') errors.consent = 'تأیید عضویت الزامی است.';
  return result(errors, value);
}

export function validateOrder(body) {
  const errors = {};
  const value = {
    name: cleanText(body.name, 60),
    contact: cleanText(body.contact, 80),
    service: cleanText(body.service, 100),
    budget: cleanText(body.budget, 60),
    timeline: cleanText(body.timeline, 60),
    description: cleanMultiline(body.description, 3000),
    visitorId: cleanText(body.visitorId, 64)
  };
  if (!isName(value.name)) errors.name = 'نام و نام خانوادگی معتبر نیست.';
  if (!isContact(value.contact)) errors.contact = 'شماره موبایل، ایمیل یا آیدی معتبر وارد کنید.';
  if (!value.service) errors.service = 'نوع خدمت را انتخاب کنید.';
  if (value.description.length < 15) errors.description = 'توضیحات پروژه باید حداقل ۱۵ کاراکتر باشد.';
  if (body.consent !== true) errors.consent = 'تأیید ثبت سفارش الزامی است.';
  return result(errors, value);
}

export function validateTrack(body) {
  if (!body || !Array.isArray(body.events)) return { ok: false, error: 'ساختار رویدادها نامعتبر است.' };
  const clean = (v, max = 40) => cleanText(v, max).replace(/[^a-zA-Z0-9_\-/.:]/g, '').slice(0, max);
  const visitorId = clean(body.visitorId, 64) || 'anon';
  const sessionId = clean(body.sessionId, 64) || 's';
  const events = [];
  for (const raw of body.events.slice(0, 40)) {
    if (!raw || typeof raw !== 'object') continue;
    if (!TRACK_TYPES.includes(raw.type)) continue;
    const ev = {
      type: raw.type,
      page: clean(raw.page, 60),
      section: clean(raw.section, 30),
      projectId: clean(raw.projectId, 60),
      category: clean(raw.category, 30),
      target: clean(raw.target, 60),
      meta: {},
      ts: toIsoOrNow(raw.ts)
    };
    if (raw.meta && typeof raw.meta === 'object') {
      if (raw.meta.ms != null) ev.meta.ms = Math.max(0, Math.min(Number(raw.meta.ms) || 0, 3600000));
      if (raw.meta.ref) ev.meta.ref = cleanText(raw.meta.ref, 20);
    }
    events.push(ev);
  }
  return { ok: true, value: { visitorId, sessionId, events } };
}

/* ---------- CMS: نمونه‌کار ---------- */
export function validateProject(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);

  if (!partial || has('title')) {
    out.title = cleanText(body.title, 120);
    if (out.title.length < 3) errors.title = 'عنوان پروژه باید حداقل ۳ کاراکتر باشد.';
  }
  if (!partial || has('slug')) {
    out.slug = slugify(body.slug || body.title || '');
    if (!PATTERNS.slug.test(out.slug)) errors.slug = 'نامک (slug) معتبر نیست؛ فقط حروف فارسی/انگلیسی، عدد و خط تیره.';
  }
  if (has('category')) out.category = cleanText(body.category, 30) || 'web';
  else if (!partial) out.category = 'web';
  if (has('summary')) out.summary = cleanText(body.summary, 400);
  else if (!partial) out.summary = '';
  if (has('challenge')) out.challenge = cleanMultiline(body.challenge, 1500);
  else if (!partial) out.challenge = '';
  if (has('solution')) out.solution = cleanMultiline(body.solution, 1500);
  else if (!partial) out.solution = '';
  if (has('tools')) out.tools = toStringArray(body.tools);
  else if (!partial) out.tools = [];
  if (has('year')) out.year = cleanText(body.year, 20);
  else if (!partial) out.year = '';
  if (has('role')) out.role = cleanText(body.role, 80);
  else if (!partial) out.role = '';
  if (has('image')) {
    out.image = cleanText(body.image, 400);
    if (out.image && !isSafeUrl(out.image)) errors.image = 'آدرس تصویر باید با https:// یا / شروع شود.';
  } else if (!partial) out.image = '';
  if (has('link')) {
    out.link = cleanText(body.link, 400);
    if (out.link && !isSafeUrl(out.link)) errors.link = 'لینک پروژه باید با https:// یا / شروع شود.';
  } else if (!partial) out.link = '';
  if (has('accent')) {
    const a = cleanText(body.accent, 160);
    out.accent = PATTERNS.color.test(a) ? a : '';
  } else if (!partial) out.accent = '';
  if (has('icon')) out.icon = PATTERNS.icon.test(String(body.icon || '')) ? String(body.icon) : 'layout';
  else if (!partial) out.icon = 'layout';
  if (has('featured')) out.featured = toBool(body.featured) ? 1 : 0;
  else if (!partial) out.featured = 0;
  if (has('published')) out.published = toBool(body.published) ? 1 : 0;
  else if (!partial) out.published = 1;
  if (has('sort')) out.sort = toInt(body.sort, 0, 0, 9999);
  else if (!partial) out.sort = 0;
  return result(errors, out);
}

/* ---------- CMS: مقاله ---------- */
export function validateArticle(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);

  if (!partial || has('title')) {
    out.title = cleanText(body.title, 160);
    if (out.title.length < 3) errors.title = 'عنوان مقاله باید حداقل ۳ کاراکتر باشد.';
  }
  if (!partial || has('slug')) {
    out.slug = slugify(body.slug || body.title || '');
    if (!PATTERNS.slug.test(out.slug)) errors.slug = 'نامک (slug) معتبر نیست.';
  }
  if (has('excerpt')) out.excerpt = cleanText(body.excerpt, 400);
  else if (!partial) out.excerpt = '';
  if (has('blocks')) {
    const rb = validateBlocks(body.blocks);
    if (!rb.ok) errors.blocks = rb.error;
    else out.blocks = rb.value;
  } else if (!partial) out.blocks = [];
  if (has('content')) {
    out.content = cleanMultiline(body.content, 60000);
  } else if (!partial) out.content = '';
  if (!partial) {
    const hasBlocks = Array.isArray(out.blocks) && out.blocks.length > 0;
    if (!hasBlocks && String(out.content || '').length < 20) errors.content = 'متن مقاله باید حداقل ۲۰ کاراکتر باشد یا حداقل یک بلوک محتوا اضافه کنید.';
  }
  if (has('cover')) {
    out.cover = cleanText(body.cover, 400);
    if (out.cover && !isSafeUrl(out.cover)) errors.cover = 'آدرس تصویر کاور باید با https:// یا / شروع شود.';
  } else if (!partial) out.cover = '';
  if (has('category')) out.category = cleanText(body.category, 40) || 'design';
  else if (!partial) out.category = 'design';
  if (has('tags')) out.tags = toStringArray(body.tags, 12, 40);
  else if (!partial) out.tags = [];
  if (has('status')) out.status = oneOf(body.status, ARTICLE_STATUS, 'draft');
  else if (!partial) out.status = 'draft';
  if (has('featured')) out.featured = toBool(body.featured) ? 1 : 0;
  else if (!partial) out.featured = 0;
  if (has('publishedAt')) out.published_at = body.publishedAt ? toIsoOrNow(body.publishedAt) : null;
  else if (!partial) out.published_at = out.status === 'published' ? new Date().toISOString() : null;
  else if (has('status') && out.status === 'published') out.published_at = new Date().toISOString();
  return result(errors, out);
}

/* ---------- CMS: خدمت ---------- */
export function validateService(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);

  if (!partial || has('title')) {
    out.title = cleanText(body.title, 120);
    if (out.title.length < 3) errors.title = 'عنوان خدمت باید حداقل ۳ کاراکتر باشد.';
  }
  if (!partial || has('slug')) {
    out.slug = slugify(body.slug || body.title || '');
    if (!PATTERNS.slug.test(out.slug)) errors.slug = 'نامک (slug) معتبر نیست.';
  }
  if (has('icon')) out.icon = PATTERNS.icon.test(String(body.icon || '')) ? String(body.icon) : 'layout';
  else if (!partial) out.icon = 'layout';
  if (has('summary')) out.summary = cleanText(body.summary, 400);
  else if (!partial) out.summary = '';
  if (has('description')) out.description = cleanMultiline(body.description, 20000);
  else if (!partial) out.description = '';
  if (has('features')) out.features = toStringArray(body.features, 20, 120);
  else if (!partial) out.features = [];
  if (has('priceFrom')) out.price_from = toInt(body.priceFrom, 0, 0, 1e12);
  else if (!partial) out.price_from = 0;
  if (has('duration')) out.duration = cleanText(body.duration, 60);
  else if (!partial) out.duration = '';
  if (has('sort')) out.sort = toInt(body.sort, 0, 0, 9999);
  else if (!partial) out.sort = 0;
  if (has('published')) out.published = toBool(body.published) ? 1 : 0;
  else if (!partial) out.published = 1;
  return result(errors, out);
}

/* ---------- CRM: لید، سفارش، پیام، عضو، فروش ---------- */
export function validateLead(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);

  if (!partial || has('name')) {
    out.name = cleanText(body.name, 80);
    if (out.name.length < 2) errors.name = 'نام مشتری معتبر نیست.';
  }
  if (has('contact')) {
    out.contact = cleanText(body.contact, 80);
    if (out.contact && !isContact(out.contact)) errors.contact = 'اطلاعات تماس معتبر نیست.';
  } else if (!partial) out.contact = '';
  if (has('service')) out.service = cleanText(body.service, 100);
  else if (!partial) out.service = '';
  if (has('source')) out.source = oneOf(body.source, LEAD_SOURCES, 'manual');
  else if (!partial) out.source = 'manual';
  if (has('status')) out.status = oneOf(body.status, LEAD_STATUS, 'new');
  else if (!partial) out.status = 'new';
  if (has('value')) out.value = toInt(body.value, 0, 0, 1e12);
  else if (!partial) out.value = 0;
  if (has('note')) out.note = cleanMultiline(body.note, 1500);
  else if (!partial) out.note = '';
  if (has('orderId')) out.order_id = cleanText(body.orderId, 64);
  else if (!partial) out.order_id = '';
  if (has('visitorId')) out.visitor_id = cleanText(body.visitorId, 64);
  else if (!partial) out.visitor_id = '';
  return result(errors, out);
}

export function validateOrderUpdate(body) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);
  if (has('status')) out.status = oneOf(body.status, ORDER_STATUS, 'new');
  if (has('priority')) out.priority = oneOf(body.priority, ORDER_PRIORITY, 'normal');
  if (has('adminNote')) out.admin_note = cleanMultiline(body.adminNote, 1500);
  if (has('service')) out.service = cleanText(body.service, 100);
  if (has('budget')) out.budget = cleanText(body.budget, 60);
  if (has('timeline')) out.timeline = cleanText(body.timeline, 60);
  if (!Object.keys(out).length) errors.form = 'داده‌ای برای به‌روزرسانی ارسال نشده است.';
  return result(errors, out);
}

export function validateMessageUpdate(body) {
  const errors = {};
  const out = {};
  if (Object.prototype.hasOwnProperty.call(body, 'status')) out.status = oneOf(body.status, MSG_STATUS, 'new');
  if (Object.prototype.hasOwnProperty.call(body, 'subject')) out.subject = cleanText(body.subject, 100);
  if (!Object.keys(out).length) errors.form = 'داده‌ای برای به‌روزرسانی ارسال نشده است.';
  return result(errors, out);
}

export function validateMemberUpdate(body) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);
  if (has('name')) {
    out.name = cleanText(body.name, 60);
    if (!isName(out.name)) errors.name = 'نام معتبر نیست.';
  }
  if (has('email')) {
    out.email = cleanText(body.email, 120).toLowerCase();
    if (!isEmail(out.email)) errors.email = 'ایمیل معتبر نیست.';
  }
  if (has('interest')) out.interest = /^[a-z0-9_-]{2,24}$/.test(String(body.interest)) ? String(body.interest) : 'all';
  if (has('status')) out.status = oneOf(body.status, MEMBER_STATUS, 'active');
  if (has('source')) out.source = oneOf(body.source, ['newsletter', 'login_page', 'manual', 'other'], 'manual');
  if (!Object.keys(out).length) errors.form = 'داده‌ای برای به‌روزرسانی ارسال نشده است.';
  return result(errors, out);
}

export function validateSale(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);
  if (!partial || has('customer')) {
    out.customer = cleanText(body.customer, 80);
    if (out.customer.length < 2) errors.customer = 'نام مشتری معتبر نیست.';
  }
  if (has('service')) out.service = cleanText(body.service, 100);
  else if (!partial) out.service = '';
  if (!partial || has('amount')) {
    out.amount = toInt(body.amount, 0, 0, 1e12);
    if (out.amount <= 0) errors.amount = 'مبلغ باید بزرگ‌تر از صفر باشد.';
  }
  if (has('status')) out.status = oneOf(body.status, SALE_STATUS, 'paid');
  else if (!partial) out.status = 'paid';
  if (has('method')) out.method = cleanText(body.method, 40);
  else if (!partial) out.method = '';
  if (has('date')) out.date = toIsoOrNow(body.date);
  else if (!partial) out.date = new Date().toISOString();
  if (has('note')) out.note = cleanMultiline(body.note, 600);
  else if (!partial) out.note = '';
  if (has('leadId')) out.lead_id = cleanText(body.leadId, 64);
  else if (!partial) out.lead_id = '';
  if (has('orderId')) out.order_id = cleanText(body.orderId, 64);
  else if (!partial) out.order_id = '';
  return result(errors, out);
}

/* ---------- CMS: محصول ---------- */
export function validateProduct(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);

  if (!partial || has('title')) {
    out.title = cleanText(body.title, 140);
    if (out.title.length < 3) errors.title = 'عنوان محصول باید حداقل ۳ کاراکتر باشد.';
  }
  if (!partial || has('slug')) {
    out.slug = slugify(body.slug || body.title || '');
    if (!PATTERNS.slug.test(out.slug)) errors.slug = 'نامک (slug) معتبر نیست.';
  }
  if (has('subtitle')) out.subtitle = cleanText(body.subtitle, 400);
  else if (!partial) out.subtitle = '';
  if (has('category')) out.category = cleanText(body.category, 30) || 'other';
  else if (!partial) out.category = 'other';
  if (has('price')) out.price = toInt(body.price, 0, 0, 1e12);
  else if (!partial) out.price = 0;
  if (has('priceLabel')) out.price_label = cleanText(body.priceLabel, 40) || 'استعلامی';
  else if (!partial) out.price_label = 'استعلامی';
  if (has('cover')) {
    out.cover = cleanText(body.cover, 400);
    if (out.cover && !isSafeUrl(out.cover)) errors.cover = 'آدرس تصویر باید با https:// یا / شروع شود.';
  } else if (!partial) out.cover = '';
  if (has('icon')) out.icon = PATTERNS.icon.test(String(body.icon || '')) ? String(body.icon) : 'cube';
  else if (!partial) out.icon = 'cube';
  if (has('features')) out.features = toStringArray(body.features, 20, 160);
  else if (!partial) out.features = [];
  if (has('blocks')) {
    const rb = validateBlocks(body.blocks);
    if (!rb.ok) errors.blocks = rb.error;
    else out.blocks = rb.value;
  } else if (!partial) out.blocks = [];
  if (has('ctaLabel')) out.cta_label = cleanText(body.ctaLabel, 60) || 'ثبت سفارش';
  else if (!partial) out.cta_label = 'ثبت سفارش';
  if (has('ctaHref')) {
    out.cta_href = cleanText(body.ctaHref, 400) || '/order';
    if (!isSafeUrl(out.cta_href)) errors.ctaHref = 'لینک دکمه باید با https:// یا / شروع شود.';
  } else if (!partial) out.cta_href = '/order';
  if (has('status')) out.status = oneOf(body.status, ARTICLE_STATUS, 'draft');
  else if (!partial) out.status = 'draft';
  if (has('featured')) out.featured = toBool(body.featured) ? 1 : 0;
  else if (!partial) out.featured = 0;
  if (has('sort')) out.sort = toInt(body.sort, 0, 0, 9999);
  else if (!partial) out.sort = 0;
  return result(errors, out);
}

/* ---------- CMS: صفحه سفارشی ---------- */
export function validatePage(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body || {}, k);

  if (!partial || has('title')) {
    out.title = cleanText(body.title, 140);
    if (out.title.length < 3) errors.title = 'عنوان صفحه باید حداقل ۳ کاراکتر باشد.';
  }
  if (!partial || has('slug')) {
    out.slug = slugify(body.slug || body.title || '');
    if (!PATTERNS.slug.test(out.slug)) errors.slug = 'نامک (slug) معتبر نیست.';
  }
  if (has('excerpt')) out.excerpt = cleanText(body.excerpt, 400);
  else if (!partial) out.excerpt = '';
  if (has('blocks')) {
    const rb = validateBlocks(body.blocks);
    if (!rb.ok) errors.blocks = rb.error;
    else out.blocks = rb.value;
  } else if (!partial) out.blocks = [];
  if (has('status')) out.status = oneOf(body.status, ARTICLE_STATUS, 'draft');
  else if (!partial) out.status = 'draft';
  if (has('showInFooter')) out.show_in_footer = toBool(body.showInFooter) ? 1 : 0;
  else if (!partial) out.show_in_footer = 0;
  if (has('sort')) out.sort = toInt(body.sort, 0, 0, 9999);
  else if (!partial) out.sort = 0;
  return result(errors, out);
}

/* ---------- تنظیمات سایت ---------- */
export function validateSetting(body) {
  const errors = {};
  const key = cleanText(body.key, 40);
  if (!SETTINGS_KEYS.includes(key)) {
    return result({ key: 'کلید تنظیمات نامعتبر است.' }, {});
  }
  if (key === 'brand') {
    const rb = validateBrand(body.value);
    if (!rb.ok) return result({ value: Object.values(rb.errors)[0] }, {});
    return result({}, { key, value: JSON.stringify(rb.value) });
  }
  let value = body.value;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { /* مقدار رشته‌ای ساده */ }
  }
  if (value === undefined) return result({ value: 'مقدار تنظیمات ارسال نشده است.' }, {});
  if (key === 'site' || key === 'hero' || key === 'about' || key === 'form' || key === 'seo') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return result({ value: 'ساختار این تنظیمات باید شیء JSON باشد.' }, {});
    }
  } else if (key === 'skills' || key === 'software' || key === 'process' || key === 'categories' || key === 'articleCategories') {
    if (!Array.isArray(value)) return result({ value: 'ساختار این تنظیمات باید آرایه JSON باشد.' }, {});
  }
  const serialized = JSON.stringify(value);
  if (serialized.length > 200000) return result({ value: 'حجم تنظیمات بیش از حد مجاز است.' }, {});
  return result(errors, { key, value: serialized });
}
