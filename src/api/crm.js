/* API سرنخ‌ها و فروش (CRM) — کاملاً جدا از مدیریت محتوا */
import { json, readJson, HttpError, nowIso, newId } from '../lib/http.js';
import {
  validateLead, validateOrderUpdate, validateMessageUpdate, validateMemberUpdate,
  validateMember, validateSale, cleanText
} from '../lib/validate.js';

function parseMeta(value) {
  try { return JSON.parse(value || '{}'); } catch { return {}; }
}

const map = {
  orders: (r) => ({
    id: r.id, code: r.code, name: r.name, contact: r.contact, service: r.service, budget: r.budget,
    timeline: r.timeline, description: r.description, status: r.status, priority: r.priority,
    adminNote: r.admin_note, visitorId: r.visitor_id, createdAt: r.created_at, updatedAt: r.updated_at
  }),
  leads: (r) => ({
    id: r.id, name: r.name, contact: r.contact, service: r.service, source: r.source, status: r.status,
    value: r.value, note: r.note, orderId: r.order_id, visitorId: r.visitor_id, createdAt: r.created_at, updatedAt: r.updated_at
  }),
  messages: (r) => ({
    id: r.id, name: r.name, contact: r.contact, subject: r.subject, message: r.message, status: r.status,
    visitorId: r.visitor_id, createdAt: r.created_at, updatedAt: r.updated_at
  }),
  members: (r) => ({
    id: r.id, name: r.name, email: r.email, interest: r.interest, status: r.status, source: r.source,
    visitorId: r.visitor_id, createdAt: r.created_at
  }),
  sales: (r) => ({
    id: r.id, customer: r.customer, service: r.service, amount: r.amount, status: r.status, method: r.method,
    date: r.date, note: r.note, leadId: r.lead_id, orderId: r.order_id, createdAt: r.created_at, updatedAt: r.updated_at
  })
};

const TABLES = { orders: 'orders', leads: 'leads', messages: 'messages', members: 'members', sales: 'sales' };

function tableOf(collection) {
  if (!TABLES[collection]) throw new HttpError(404, 'مجموعه CRM یافت نشد.');
  return TABLES[collection];
}

export async function state(request, env) {
  const db = env.DB;
  const [orders, leads, messages, members, sales, events] = await Promise.all([
    db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM leads ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM messages ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM members ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM sales ORDER BY date DESC').all(),
    db.prepare('SELECT * FROM events ORDER BY ts DESC LIMIT 15000').all()
  ]);
  const evs = (events.results || []).map((e) => ({
    id: e.id, visitorId: e.visitor_id, sessionId: e.session_id, type: e.type, page: e.page,
    section: e.section, projectId: e.project_id, category: e.category, target: e.target,
    meta: parseMeta(e.meta), ts: e.ts
  })).reverse();
  return json({
    ok: true,
    data: {
      orders: (orders.results || []).map(map.orders),
      leads: (leads.results || []).map(map.leads),
      messages: (messages.results || []).map(map.messages),
      members: (members.results || []).map(map.members),
      sales: (sales.results || []).map(map.sales),
      events: evs,
      generatedAt: nowIso()
    }
  });
}

async function updateRow(db, table, id, fields, { touch = true } = {}) {
  const keys = Object.keys(fields);
  if (!keys.length) throw new HttpError(422, 'داده‌ای برای به‌روزرسانی ارسال نشده است.');
  const sql = 'UPDATE ' + table + ' SET ' + keys.map((k) => k + ' = ?').join(', ') + (touch ? ', updated_at = ?' : '') + ' WHERE id = ?';
  const args = keys.map((k) => fields[k]);
  if (touch) args.push(nowIso());
  args.push(id);
  await db.prepare(sql).bind(...args).run();
}

export async function create(request, env, collection) {
  const table = tableOf(collection);
  const body = await readJson(request, 32 * 1024);
  const now = nowIso();

  if (collection === 'leads') {
    const { ok, errors, value } = validateLead(body, { partial: false });
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    const id = newId('lead');
    await env.DB.prepare(
      'INSERT INTO leads (id, name, contact, service, source, status, value, note, order_id, visitor_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.name, value.contact, value.service, value.source, value.status, value.value, value.note, value.order_id, value.visitor_id, now, now).run();
    return json({ ok: true, id }, 201);
  }

  if (collection === 'members') {
    const { ok, errors, value } = validateMember(Object.assign({}, body, { source: body.source || 'manual', consent: true }));
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    const dup = await env.DB.prepare('SELECT id FROM members WHERE email = ?').bind(value.email).first();
    if (dup) throw new HttpError(409, 'عضوی با این ایمیل از قبل وجود دارد.');
    const id = newId('mem');
    await env.DB.prepare(
      'INSERT INTO members (id, name, email, interest, status, source, visitor_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.name, value.email, value.interest, 'active', value.source, value.visitorId, now).run();
    return json({ ok: true, id }, 201);
  }

  if (collection === 'sales') {
    const { ok, errors, value } = validateSale(body, { partial: false });
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    const id = newId('sale');
    await env.DB.prepare(
      'INSERT INTO sales (id, customer, service, amount, status, method, date, note, lead_id, order_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id, value.customer, value.service, value.amount, value.status, value.method, value.date, value.note, value.lead_id, value.order_id, now, now).run();
    return json({ ok: true, id }, 201);
  }

  throw new HttpError(405, 'ایجاد این نوع داده از پنل مجاز نیست.');
}

export async function update(request, env, collection, id) {
  const table = tableOf(collection);
  const existing = await env.DB.prepare('SELECT * FROM ' + table + ' WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError(404, 'مورد مورد نظر پیدا نشد.');
  const body = await readJson(request, 32 * 1024);

  if (collection === 'orders') {
    const { ok, errors, value } = validateOrderUpdate(body);
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    await updateRow(env.DB, 'orders', id, value);
    return json({ ok: true, id });
  }
  if (collection === 'leads') {
    const { ok, errors, value } = validateLead(body, { partial: true });
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    await updateRow(env.DB, 'leads', id, value);
    return json({ ok: true, id });
  }
  if (collection === 'messages') {
    const { ok, errors, value } = validateMessageUpdate(body);
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    await updateRow(env.DB, 'messages', id, value);
    return json({ ok: true, id });
  }
  if (collection === 'members') {
    const { ok, errors, value } = validateMemberUpdate(body);
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    if (value.email) {
      const dup = await env.DB.prepare('SELECT id FROM members WHERE email = ? AND id != ?').bind(value.email, id).first();
      if (dup) throw new HttpError(409, 'این ایمیل برای عضو دیگری ثبت شده است.');
    }
    await updateRow(env.DB, 'members', id, value, { touch: false });
    return json({ ok: true, id });
  }
  if (collection === 'sales') {
    const { ok, errors, value } = validateSale(body, { partial: true });
    if (!ok) throw new HttpError(422, Object.values(errors)[0], { errors });
    await updateRow(env.DB, 'sales', id, value);
    return json({ ok: true, id });
  }
  throw new HttpError(404, 'مجموعه یافت نشد.');
}

export async function remove(request, env, collection, id) {
  const table = tableOf(collection);
  const existing = await env.DB.prepare('SELECT id FROM ' + table + ' WHERE id = ?').bind(id).first();
  if (!existing) throw new HttpError(404, 'مورد مورد نظر پیدا نشد.');
  await env.DB.prepare('DELETE FROM ' + table + ' WHERE id = ?').bind(id).run();
  return json({ ok: true, id });
}

export { cleanText };
