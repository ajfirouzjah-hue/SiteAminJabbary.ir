/* ==========================================================================
   CRM — سرنخ‌ها و فروش (کاملاً جدا از مدیریت محتوا)
   قیف سرنخ‌ها، سفارش‌ها، پیام‌ها، اعضا، فروش و رفتار بازدیدکنندگان
   ========================================================================== */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.charts;
  var esc = U.escapeHtml;

  var LEAD_STATUS = {
    new: { label: 'جدید', color: '#38bdf8' },
    contacted: { label: 'تماس گرفته‌شده', color: '#f59e0b' },
    qualified: { label: 'واجد شرایط', color: '#a855f7' },
    proposal: { label: 'پیش‌فاکتور ارسال‌شده', color: '#eab308' },
    won: { label: 'موفق (فروش)', color: '#10b981' },
    lost: { label: 'ناموفق', color: '#f43f5e' }
  };
  var ORDER_STATUS = {
    new: { label: 'جدید', badge: 'badge-accent' },
    reviewing: { label: 'در حال بررسی', badge: 'badge-info' },
    quoted: { label: 'پیش‌فاکتور ارسال‌شده', badge: 'badge-warning' },
    accepted: { label: 'تأییدشده', badge: 'badge-gold' },
    in_progress: { label: 'در حال اجرا', badge: 'badge-info' },
    delivered: { label: 'تحویل‌شده', badge: 'badge-accent' },
    rejected: { label: 'ردشده', badge: 'badge-danger' }
  };
  var ORDER_PRIORITY = { low: 'کم', normal: 'عادی', high: 'فوری' };
  var MSG_STATUS = { new: { label: 'جدید', badge: 'badge-accent' }, read: { label: 'خوانده‌شده', badge: 'badge-info' }, replied: { label: 'پاسخ داده‌شده', badge: 'badge-warning' }, archived: { label: 'بایگانی', badge: '' } };
  var MEMBER_STATUS = { active: { label: 'فعال', badge: 'badge-accent' }, unsubscribed: { label: 'لغو عضویت', badge: '' } };
  var SALE_STATUS = { paid: { label: 'تسویه‌شده', badge: 'badge-accent' }, pending: { label: 'در انتظار', badge: 'badge-warning' } };
  var SOURCES = { order: 'فرم سفارش', contact: 'فرم تماس', newsletter: 'خبرنامه', login_page: 'صفحه عضویت', referral: 'معرفی مشتری', manual: 'ثبت دستی', other: 'سایر' };
  var PAY_METHODS = ['کارت به کارت', 'درگاه پرداخت', 'چک', 'نقدی'];
  var SECTION_LABELS = { home: 'خانه', featured: 'نمونه‌کارهای شاخص', services: 'خدمات', articles: 'مقالات', cta: 'دعوت به اقدام', 'work-intro': 'معرفی نمونه‌کارها', work: 'فهرست نمونه‌کارها', 'articles-intro': 'معرفی مقالات', 'articles-list': 'فهرست مقالات', 'services-intro': 'معرفی خدمات', 'services-list': 'فهرست خدمات', process: 'روند کار', 'order-intro': 'معرفی سفارش', order: 'فرم سفارش', 'contact-intro': 'معرفی تماس', contact: 'فرم تماس', about: 'درباره من', 'about-intro': 'معرفی درباره من', values: 'ارزش‌ها', skills: 'مهارت‌ها' };
  var PAGE_LABELS = { home: 'صفحه اصلی', portfolio: 'نمونه‌کارها', project: 'جزئیات نمونه‌کار', articles: 'فهرست مقالات', article: 'مقاله', services: 'خدمات', service: 'جزئیات خدمت', order: 'ثبت سفارش', about: 'درباره من', contact: 'تماس با من' };

  var state = {
    view: 'dashboard',
    range: 30,
    search: '',
    data: { orders: [], leads: [], messages: [], members: [], sales: [], events: [] },
    titles: {},
    filters: { orders: { status: 'all' }, messages: { status: 'all' }, members: { interest: 'all', status: 'all' }, sales: { status: 'all' }, visitors: { identified: 'all' } },
    sort: { orders: { key: 'createdAt', dir: 'desc' }, members: { key: 'createdAt', dir: 'desc' }, sales: { key: 'date', dir: 'desc' }, visitors: { key: 'lastSeen', dir: 'desc' } },
    d: null,
    modal: null,
    drawer: null
  };

  var contentEl, modalEl, modalTitleEl, modalBodyEl, drawerBackdrop;

  /* ======================================================================
     کمکی‌ها
     ====================================================================== */
  function handleError(err) {
    if (err && err.status === 401) { window.location.replace('/login?next=/crm'); return; }
    U.toast(err && err.message ? err.message : 'خطایی رخ داد', 'error');
  }

  function compactToman(n) {
    var num = Number(n) || 0;
    if (num >= 1000000000) return U.toFa((num / 1000000000).toFixed(1).replace(/\.0$/, '')) + ' میلیارد تومان';
    if (num >= 1000000) return U.toFa(Math.round(num / 1000000)) + ' میلیون تومان';
    return U.formatToman(num);
  }
  function shortId(id) { var s = String(id || '').replace(/^v_/, ''); return s.length > 8 ? s.slice(0, 8) : s; }
  function toDateInput(iso) { var d = new Date(iso); if (isNaN(d.getTime())) d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fromDateInput(v) { if (!v) return new Date().toISOString(); var d = new Date(v + 'T12:00:00'); return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(); }
  function titleOf(slug) { return state.titles[slug] || slug; }
  function sourceLabel(s) { return SOURCES[s] || s || 'نامشخص'; }
  function optionsHtml(list, selected) {
    return list.map(function (o) {
      var v = typeof o === 'string' ? o : o.id;
      var l = typeof o === 'string' ? o : o.label;
      return '<option value="' + esc(v) + '"' + (String(v) === String(selected) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }
  function emptyBlock(title, text) {
    return '<div class="crm-empty"><strong>' + esc(title) + '</strong><span>' + esc(text || '') + '</span></div>';
  }
  function openModal(title, bodyHtml, opts) {
    opts = opts || {};
    modalTitleEl.textContent = title;
    modalBodyEl.innerHTML = bodyHtml;
    if (state.modal) { try { state.modal.close(); } catch (e) { /* */ } }
    state.modal = U.openModal(modalEl, {
      initialFocus: opts.initialFocus || modalBodyEl.querySelector('input:not([type="hidden"]), select, textarea, button') || modalEl.querySelector('button'),
      onClose: function () { state.modal = null; }
    });
    return state.modal;
  }
  function confirmDialog(title, text, confirmLabel) {
    return new Promise(function (resolve) {
      var body = '<p style="color:var(--text-muted);margin-bottom:18px">' + esc(text) + '</p>' +
        '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-confirm-no>انصراف</button>' +
        '<button type="button" class="btn btn-danger" data-confirm-yes>' + esc(confirmLabel || 'حذف') + '</button></div>';
      var dialog = openModal(title, body, { initialFocus: modalEl.querySelector('[data-confirm-no]') });
      var done = false;
      modalEl.querySelector('[data-confirm-no]').addEventListener('click', function () { done = true; resolve(false); dialog.close(); });
      modalEl.querySelector('[data-confirm-yes]').addEventListener('click', function () { done = true; resolve(true); dialog.close(); });
      modalEl.addEventListener('mousedown', function (e) { if (e.target === modalEl && !done) { done = true; resolve(false); } });
    });
  }
  function fieldHtml(f, value) {
    var id = 'cf_' + f.name;
    var val = value == null ? '' : String(value);
    var control;
    if (f.type === 'select') {
      control = '<select class="select" id="' + id + '" name="' + f.name + '">' + optionsHtml(f.options || [], val) + '</select>';
    } else if (f.type === 'textarea') {
      control = '<textarea class="textarea" id="' + id + '" name="' + f.name + '" rows="' + (f.rows || 3) + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(val) + '</textarea>';
    } else if (f.type === 'number') {
      control = '<input class="input" type="number" inputmode="numeric" min="0" step="100000" dir="ltr" id="' + id + '" name="' + f.name + '" value="' + esc(val) + '" />';
    } else {
      control = '<input class="input" type="' + (f.type || 'text') + '" id="' + id + '" name="' + f.name + '" value="' + esc(val) + '" placeholder="' + esc(f.placeholder || '') + '"' + (f.ltr ? ' dir="ltr"' : '') + ' />';
    }
    return '<div class="field' + (f.full ? ' full' : '') + '"><label for="' + id + '">' + esc(f.label) + (f.required ? ' <span aria-hidden="true">*</span>' : '') + '</label>' + control +
      '<span class="error" id="' + id + 'Error" aria-live="polite"></span></div>';
  }
  function readField(form, name, type) {
    var el = form.querySelector('[name="' + name + '"]');
    if (!el) return '';
    if (type === 'number') return Number(U.normalizeDigits(el.value).replace(/[^\d.-]/g, '')) || 0;
    return el.value.trim();
  }
  function openFormModal(opts) {
    var body = '<form id="crmForm" class="modal-form" novalidate>' +
      '<div class="auth-alert" id="crmFormAlert" role="alert"><span id="crmFormAlertText"></span></div>' +
      '<div class="form-row">' + opts.fields.map(function (f) { return fieldHtml(f, (opts.values || {})[f.name]); }).join('') + '</div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-cancel>انصراف</button>' +
      '<button type="submit" class="btn btn-primary">' + esc(opts.submitLabel || 'ذخیره') + '</button></div></form>';
    var dialog = openModal(opts.title, body);
    var form = document.getElementById('crmForm');
    form.querySelector('[data-cancel]').addEventListener('click', function () { dialog.close(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {};
      var ok = true;
      opts.fields.forEach(function (f) {
        var input = form.querySelector('[name="' + f.name + '"]');
        var errEl = document.getElementById('cf_' + f.name + 'Error');
        var raw = input ? input.value.trim() : '';
        var msg = '';
        var val = f.type === 'number' ? Number(U.normalizeDigits(raw).replace(/[^\d.-]/g, '')) || 0 : raw;
        if (f.required && (f.type === 'number' ? val <= 0 : !val)) msg = 'این فیلد الزامی است.';
        else if (f.type === 'email' && val && !U.isValidEmail(val)) msg = 'ایمیل معتبر نیست.';
        if (errEl) errEl.textContent = msg;
        if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
        if (msg) ok = false;
        data[f.name] = val;
      });
      if (!ok) { var first = form.querySelector('[aria-invalid="true"]'); if (first) first.focus(); return; }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> در حال ذخیره…';
      opts.onSubmit(data).then(function () { dialog.close(); }).catch(function (err) {
        var box = document.getElementById('crmFormAlert');
        document.getElementById('crmFormAlertText').textContent = err && err.message ? err.message : 'ذخیره ناموفق بود.';
        box.classList.add('is-show');
        btn.disabled = false; btn.textContent = opts.submitLabel || 'ذخیره';
        if (err && err.status === 401) handleError(err);
      });
    });
  }

  /* ======================================================================
     تحلیل داده‌ها (بازدیدکنندگان، قیف، فروش)
     ====================================================================== */
  function computeDerived() {
    var now = Date.now();
    var cutoff = state.range === 'all' ? 0 : now - Number(state.range) * 86400000;
    var inRange = function (iso) { var t = new Date(iso).getTime(); return !isNaN(t) && t >= cutoff; };
    var evs = state.data.events.filter(function (e) { return inRange(e.ts); }).sort(function (a, b) { return a.ts < b.ts ? -1 : 1; });

    var orders = state.data.orders.filter(function (o) { return inRange(o.createdAt); });
    var leads = state.data.leads.filter(function (l) { return inRange(l.createdAt); });
    var messages = state.data.messages.filter(function (m) { return inRange(m.createdAt); });
    var members = state.data.members.filter(function (m) { return inRange(m.createdAt); });
    var sales = state.data.sales.filter(function (s) { return inRange(s.date); });

    var visitors = buildVisitors(evs);
    var paid = sales.filter(function (s) { return s.status === 'paid'; });
    var paidTotal = paid.reduce(function (sum, s) { return sum + (Number(s.amount) || 0); }, 0);
    var pendingTotal = sales.filter(function (s) { return s.status === 'pending'; }).reduce(function (sum, s) { return sum + (Number(s.amount) || 0); }, 0);

    state.d = {
      evs: evs, visitors: visitors,
      visitorMap: visitors.reduce(function (m, v) { m[v.id] = v; return m; }, {}),
      orders: orders, leads: leads, messages: messages, members: members, sales: sales,
      paidTotal: paidTotal, pendingTotal: pendingTotal, paidCount: paid.length
    };
  }

  function buildVisitors(evs) {
    var map = {};
    var list = [];
    evs.forEach(function (ev) {
      var id = ev.visitorId || 'anon';
      var v = map[id];
      if (!v) {
        v = map[id] = { id: id, firstSeen: ev.ts, lastSeen: ev.ts, events: [], sessions: {}, pages: {}, sections: {}, dwell: {}, projects: {}, articles: {}, services: {}, categories: {}, filters: {}, keys: { contact: 0, member: 0, order: 0, cta: 0 } };
        list.push(v);
      }
      v.events.push(ev);
      if (ev.sessionId) v.sessions[ev.sessionId] = 1;
      if (ev.ts < v.firstSeen) v.firstSeen = ev.ts;
      if (ev.ts > v.lastSeen) v.lastSeen = ev.ts;
      if (ev.type === 'page_view') { v.pages[ev.page || 'home'] = (v.pages[ev.page || 'home'] || 0) + 1; }
      else if (ev.type === 'section_view' && ev.section) v.sections[ev.section] = (v.sections[ev.section] || 0) + 1;
      else if (ev.type === 'section_dwell' && ev.section) v.dwell[ev.section] = (v.dwell[ev.section] || 0) + ((ev.meta && Number(ev.meta.ms)) || 0);
      else if (ev.type === 'project_view' && ev.projectId) {
        v.projects[ev.projectId] = (v.projects[ev.projectId] || 0) + 1;
        if (ev.category) v.categories[ev.category] = (v.categories[ev.category] || 0) + 2;
      } else if (ev.type === 'project_filter' && ev.category && ev.category !== 'all') {
        v.filters[ev.category] = (v.filters[ev.category] || 0) + 1;
        v.categories[ev.category] = (v.categories[ev.category] || 0) + 1;
      } else if (ev.type === 'article_view' && ev.projectId) v.articles[ev.projectId] = (v.articles[ev.projectId] || 0) + 1;
      else if (ev.type === 'service_view' && ev.projectId) v.services[ev.projectId] = (v.services[ev.projectId] || 0) + 1;
      else if (ev.type === 'contact_submit') v.keys.contact++;
      else if (ev.type === 'member_signup') v.keys.member++;
      else if (ev.type === 'order_submit') v.keys.order++;
      else if (ev.type === 'cta_click') v.keys.cta++;
    });

    var identity = {};
    state.data.members.forEach(function (m) { if (m.visitorId && !identity[m.visitorId]) identity[m.visitorId] = { name: m.name, contact: m.email, kind: 'عضو خبرنامه' }; });
    state.data.orders.forEach(function (o) { if (o.visitorId && !identity[o.visitorId]) identity[o.visitorId] = { name: o.name, contact: o.contact, kind: 'سفارش ' + o.code }; });
    state.data.messages.forEach(function (m) { if (m.visitorId && !identity[m.visitorId]) identity[m.visitorId] = { name: m.name, contact: m.contact, kind: 'پیام تماس' }; });
    state.data.leads.forEach(function (l) { if (l.visitorId && !identity[l.visitorId]) identity[l.visitorId] = { name: l.name, contact: l.contact, kind: 'سرنخ فروش' }; });

    list.forEach(function (v) {
      v.identity = identity[v.id] || null;
      v.sessionCount = Object.keys(v.sessions).length;
      v.eventCount = v.events.length;
      v.topCategory = topKey(v.categories);
      v.topProject = topKey(v.projects);
      v.topArticle = topKey(v.articles);
      v.topService = topKey(v.services);
    });
    return list;
  }
  function topKey(obj) {
    var best = '', bestVal = -1;
    Object.keys(obj || {}).forEach(function (k) { if (obj[k] > bestVal) { bestVal = obj[k]; best = k; } });
    return best;
  }

  /* ---------- برچسب رویدادها ---------- */
  function eventIcon(type) {
    switch (type) {
      case 'project_view': return 'eye';
      case 'article_view': return 'file';
      case 'service_view': return 'briefcase';
      case 'project_filter': return 'search';
      case 'contact_submit': return 'mail';
      case 'order_submit': return 'inbox';
      case 'member_signup': return 'users';
      case 'cta_click': return 'target';
      case 'section_dwell': return 'clock';
      case 'page_view': return 'home';
      default: return 'layout';
    }
  }
  function isKeyEvent(ev) { return ['project_view', 'article_view', 'service_view', 'contact_submit', 'order_submit', 'member_signup', 'cta_click'].indexOf(ev.type) !== -1; }
  function eventLabel(ev) {
    switch (ev.type) {
      case 'page_view': return 'ورود به ' + (PAGE_LABELS[ev.page] || ev.page || 'صفحه اصلی');
      case 'section_view': return 'بازدید بخش «' + (SECTION_LABELS[ev.section] || ev.section) + '»';
      case 'section_dwell': return 'ماندن ' + U.toFa(Math.round(((ev.meta && ev.meta.ms) || 0) / 1000)) + ' ثانیه در «' + (SECTION_LABELS[ev.section] || ev.section) + '»';
      case 'project_view': return 'مشاهده نمونه‌کار «' + titleOf(ev.projectId) + '»';
      case 'project_filter': return 'فیلتر دسته «' + (ev.category === 'all' ? 'همه' : ev.category) + '»';
      case 'article_view': return 'مطالعه مقاله «' + titleOf(ev.projectId) + '»';
      case 'service_view': return 'مشاهده خدمت «' + titleOf(ev.projectId) + '»';
      case 'cta_click': return 'کلیک روی دکمه «' + (ev.target || 'فراخوان') + '»';
      case 'contact_submit': return 'ارسال فرم تماس';
      case 'order_submit': return 'ثبت سفارش پروژه';
      case 'member_signup': return 'عضویت در خبرنامه';
      default: return ev.type;
    }
  }

  /* ======================================================================
     نماها
     ====================================================================== */
  function kpi(label, value, icon, sub) {
    return '<article class="kpi-card"><div class="kpi-top"><span class="kpi-label">' + esc(label) + '</span><span class="kpi-icon" aria-hidden="true">' + U.icon(icon, 19) + '</span></div>' +
      '<div class="kpi-value">' + esc(value) + '</div><div class="kpi-sub"><span>' + esc(sub || '') + '</span></div></article>';
  }

  function renderDashboard() {
    var d = state.d;
    var openLeads = d.leads.filter(function (l) { return l.status !== 'won' && l.status !== 'lost'; });
    var openValue = openLeads.reduce(function (s, l) { return s + (Number(l.value) || 0); }, 0);
    var wonLeads = d.leads.filter(function (l) { return l.status === 'won'; });
    var newOrders = d.orders.filter(function (o) { return o.status === 'new'; }).length;
    var newMessages = d.messages.filter(function (m) { return m.status === 'new'; }).length;
    var conversion = d.leads.length ? Math.round((wonLeads.length / d.leads.length) * 100) : 0;
    var avgSale = d.paidCount ? Math.round(d.paidTotal / d.paidCount) : 0;

    var html = '<div class="crm-head"><div><h1>داشبورد فروش و سرنخ‌ها</h1><p>تصویر کلی قیف فروش، سفارش‌ها و درآمد در بازه انتخابی</p></div>' +
      '<div class="crm-head-actions">' + rangeSelect() + '</div></div>';

    html += '<div class="kpi-grid">' +
      kpi('سرنخ‌های باز', U.formatNumber(openLeads.length), 'target', 'ارزش قیف: ' + compactToman(openValue)) +
      kpi('سفارش‌های جدید', U.formatNumber(newOrders), 'inbox', 'کل سفارش‌ها: ' + U.toFa(d.orders.length)) +
      kpi('پیام‌های جدید', U.formatNumber(newMessages), 'message', 'کل پیام‌ها: ' + U.toFa(d.messages.length)) +
      kpi('اعضای فعال', U.formatNumber(state.data.members.filter(function (m) { return m.status === 'active'; }).length), 'users', 'در بازه: ' + U.toFa(d.members.length)) +
      kpi('فروش تسویه‌شده', compactToman(d.paidTotal), 'wallet', 'در انتظار: ' + compactToman(d.pendingTotal)) +
      kpi('نرخ تبدیل به فروش', U.toFa(conversion) + '٪', 'trending-up', U.toFa(wonLeads.length) + ' از ' + U.toFa(d.leads.length) + ' سرنخ') +
      kpi('میانگین هر فروش', avgSale ? compactToman(avgSale) : '—', 'chart', 'بر اساس ' + U.toFa(d.paidCount) + ' فاکتور') +
      kpi('بازدیدکننده یکتا', U.formatNumber(d.visitors.length), 'eye', 'در بازه انتخابی') +
    '</div>';

    var funnelSteps = [
      { label: 'بازدیدکننده یکتا', value: d.visitors.length },
      { label: 'سفارش یا پیام ثبت‌شده', value: d.orders.length + d.messages.length },
      { label: 'سرنخ در قیف', value: d.leads.length },
      { label: 'سرنخ واجد شرایط / پیش‌فاکتور', value: d.leads.filter(function (l) { return l.status === 'qualified' || l.status === 'proposal' || l.status === 'won'; }).length },
      { label: 'فروش موفق', value: Math.max(wonLeads.length, d.paidCount) }
    ];
    var bySource = {};
    d.leads.forEach(function (l) { bySource[l.source || 'other'] = (bySource[l.source || 'other'] || 0) + 1; });
    var sourceItems = Object.keys(bySource).map(function (k) { return { label: sourceLabel(k), value: bySource[k] }; }).sort(function (a, b) { return b.value - a.value; });

    var months = [];
    var now = new Date();
    for (var m = 5; m >= 0; m--) {
      var dt = new Date(now.getFullYear(), now.getMonth() - m, 1);
      var key = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
      var label; try { label = new Intl.DateTimeFormat('fa-IR', { month: 'long' }).format(dt); } catch (e) { label = key; }
      months.push({ key: key, label: label, value: 0 });
    }
    state.data.sales.forEach(function (s) {
      var dd = new Date(s.date); if (isNaN(dd.getTime())) return;
      var k = dd.getFullYear() + '-' + String(dd.getMonth() + 1).padStart(2, '0');
      var found = months.filter(function (x) { return x.key === k; })[0];
      if (found) found.value += Number(s.amount) || 0;
    });

    html += '<div class="chart-grid chart-grid-3">' +
      '<section class="chart-card" aria-labelledby="funnelTitle"><div class="chart-card-head"><div><h2 id="funnelTitle">قیف فروش</h2><p>از بازدید تا فروش</p></div></div>' + C.funnel(funnelSteps) + '</section>' +
      '<section class="chart-card" aria-labelledby="sourceTitle"><div class="chart-card-head"><div><h2 id="sourceTitle">منابع ورود سرنخ‌ها</h2><p>سهم هر منبع از سرنخ‌ها</p></div></div>' + C.donut(sourceItems, { title: 'منابع سرنخ‌ها', centerLabel: 'سرنخ' }) + '</section>' +
      '<section class="chart-card" aria-labelledby="salesTrendTitle"><div class="chart-card-head"><div><h2 id="salesTrendTitle">روند فروش ۶ ماه اخیر</h2><p>ارقام به میلیون تومان</p></div></div>' +
        (months.some(function (x) { return x.value > 0; })
          ? C.barChart(months.map(function (x) { return { label: x.label, short: x.label, value: Math.round(x.value / 1000000) }; }), { title: 'روند فروش ماهانه' })
          : emptyBlock('هنوز فروشی ثبت نشده است', 'پس از ثبت اولین فاکتور، روند فروش اینجا نمایش داده می‌شود.')) + '</section>' +
    '</div>';

    var recent = d.orders.slice(0, 5);
    html += '<section class="chart-card" aria-labelledby="recentOrdersTitle"><div class="chart-card-head"><div><h2 id="recentOrdersTitle">آخرین سفارش‌ها</h2><p>تازه‌ترین درخواست‌های ثبت‌شده</p></div>' +
      '<button type="button" class="btn btn-outline btn-sm" data-view-jump="orders">مشاهده همه</button></div>' +
      (recent.length ? '<div class="crm-recent">' + recent.map(function (o) {
        var st = ORDER_STATUS[o.status] || { label: o.status, badge: '' };
        return '<div class="crm-recent-item"><span class="order-code">' + esc(o.code) + '</span>' +
          '<div class="info"><strong>' + esc(o.name) + ' — ' + esc(o.service || '') + '</strong><span>' + esc(o.budget || 'بودجه نامشخص') + ' · ' + esc(U.timeAgo(o.createdAt)) + '</span></div>' +
          '<span class="badge ' + st.badge + '">' + esc(st.label) + '</span>' +
          '<button type="button" class="btn btn-outline btn-sm" data-action="order-view" data-id="' + esc(o.id) + '">جزئیات</button></div>';
      }).join('') + '</div>' : emptyBlock('هنوز سفارشی ثبت نشده است', 'سفارش‌های فرم ثبت سفارش اینجا نمایش داده می‌شوند.')) +
    '</section>';
    return html;
  }

  function rangeSelect() {
    return '<label><span class="sr-only">بازه زمانی</span><select class="select" data-range aria-label="بازه زمانی">' +
      optionsHtml([{ id: '7', label: '۷ روز اخیر' }, { id: '30', label: '۳۰ روز اخیر' }, { id: '90', label: '۹۰ روز اخیر' }, { id: 'all', label: 'همه زمان‌ها' }], String(state.range)) + '</select></label>';
  }

  /* ---------- سرنخ‌ها (کانبان) ---------- */
  function renderLeads() {
    var q = state.search.trim().toLowerCase();
    var rows = state.data.leads.filter(function (l) {
      if (!q) return true;
      return [l.name, l.contact, l.service, l.note, sourceLabel(l.source)].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var openValue = rows.filter(function (l) { return l.status !== 'won' && l.status !== 'lost'; }).reduce(function (s, l) { return s + (Number(l.value) || 0); }, 0);

    var html = '<div class="crm-head"><div><h1>قیف سرنخ‌ها</h1><p>هر سرنخ را در مراحل فروش پیگیری کنید. سرنخ‌ها از فرم سفارش و ثبت دستی وارد می‌شوند.</p></div>' +
      '<div class="crm-head-actions"><span class="badge badge-gold">ارزش قیف باز: ' + esc(compactToman(openValue)) + '</span>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="lead-add">' + U.icon('plus', 15) + ' افزودن سرنخ</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="export-leads">' + U.icon('download', 15) + ' خروجی CSV</button></div></div>';

    html += '<div class="kanban" role="list" aria-label="قیف فروش">';
    Object.keys(LEAD_STATUS).forEach(function (key) {
      var meta = LEAD_STATUS[key];
      var list = rows.filter(function (l) { return l.status === key; });
      html += '<section class="kanban-col" role="listitem" aria-label="ستون ' + esc(meta.label) + '">' +
        '<div class="kanban-col-head"><h3><span class="dot" style="background:' + meta.color + '" aria-hidden="true"></span>' + esc(meta.label) + '</h3><span class="count">' + U.toFa(list.length) + '</span></div>';
      if (!list.length) html += '<div class="kanban-empty">سرنخی در این مرحله نیست</div>';
      else list.forEach(function (l) {
        html += '<article class="lead-card" aria-label="سرنخ ' + esc(l.name) + '">' +
          '<h4>' + esc(l.name) + '</h4>' +
          '<div class="lead-meta"><span>' + esc(l.service || '—') + '</span><br><span dir="ltr">' + esc(l.contact || '') + '</span><br>' +
          '<span>' + esc(sourceLabel(l.source)) + ' · ' + esc(U.timeAgo(l.createdAt)) + '</span>' + (l.orderId ? ' · <span class="order-code">سفارش</span>' : '') + '</div>' +
          '<div class="lead-value">' + esc(l.value ? compactToman(l.value) : 'ارزش نامشخص') + '</div>' +
          (l.note ? '<p class="lead-meta" style="margin:0">' + esc(l.note.length > 90 ? l.note.slice(0, 90) + '…' : l.note) + '</p>' : '') +
          '<div class="lead-actions"><label class="lead-status"><span class="sr-only">تغییر وضعیت ' + esc(l.name) + '</span><select class="select" data-change="lead-status" data-id="' + esc(l.id) + '" aria-label="تغییر وضعیت سرنخ">' +
            optionsHtml(Object.keys(LEAD_STATUS).map(function (k) { return { id: k, label: LEAD_STATUS[k].label }; }), l.status) + '</select></label>' +
            '<div class="lead-btns"><button type="button" class="icon-btn" data-action="lead-edit" data-id="' + esc(l.id) + '" aria-label="ویرایش ' + esc(l.name) + '" title="ویرایش">' + U.icon('edit', 15) + '</button>' +
            '<button type="button" class="icon-btn is-danger" data-action="lead-delete" data-id="' + esc(l.id) + '" aria-label="حذف ' + esc(l.name) + '" title="حذف">' + U.icon('trash', 15) + '</button></div></div>' +
          (l.status !== 'won' ? '<button type="button" class="btn btn-outline btn-sm btn-block" data-action="lead-to-sale" data-id="' + esc(l.id) + '">' + U.icon('wallet', 14) + ' تبدیل به فروش</button>' : '') +
        '</article>';
      });
      html += '</section>';
    });
    html += '</div>';
    return html;
  }

  /* ---------- سفارش‌ها ---------- */
  function renderOrders() {
    var q = state.search.trim().toLowerCase();
    var f = state.filters.orders.status;
    var rows = state.data.orders.filter(function (o) {
      if (f !== 'all' && o.status !== f) return false;
      if (!q) return true;
      return [o.code, o.name, o.contact, o.service, o.budget, o.description].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var html = '<div class="crm-head"><div><h1>سفارش‌ها</h1><p>درخواست‌های ثبت‌شده از فرم سفارش سایت؛ هر سفارش یک کد پیگیری یکتا دارد.</p></div>' +
      '<div class="crm-head-actions"><button type="button" class="btn btn-outline btn-sm" data-action="export-orders">' + U.icon('download', 15) + ' خروجی CSV</button></div></div>';

    html += '<div class="crm-toolbar"><div class="group"><label><span class="sr-only">فیلتر وضعیت سفارش</span><select class="select" data-filter="orders:status" aria-label="فیلتر وضعیت سفارش">' +
      optionsHtml([{ id: 'all', label: 'همه وضعیت‌ها' }].concat(Object.keys(ORDER_STATUS).map(function (k) { return { id: k, label: ORDER_STATUS[k].label }; })), f) + '</select></label></div>' +
      '<span class="result-count">' + U.toFa(rows.length) + ' سفارش</span></div>';

    html += '<div class="table-card"><div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th scope="col">کد</th><th scope="col">مشتری</th><th scope="col">خدمت</th><th scope="col">بودجه</th><th scope="col">وضعیت</th><th scope="col">اولویت</th><th scope="col">تاریخ</th><th scope="col">عملیات</th>' +
      '</tr></thead><tbody>';
    if (!rows.length) html += '<tr><td colspan="8">' + emptyBlock('سفارشی یافت نشد', 'با ثبت سفارش در سایت، اینجا نمایش داده می‌شود.') + '</td></tr>';
    else rows.forEach(function (o) {
      html += '<tr>' +
        '<td><span class="order-code">' + esc(o.code) + '</span></td>' +
        '<td><span class="cell-main">' + esc(o.name) + '</span><span class="cell-sub" dir="ltr">' + esc(o.contact) + '</span></td>' +
        '<td><span class="cell-main" style="font-weight:600">' + esc(o.service || '—') + '</span><span class="cell-sub">' + esc(o.timeline || '') + '</span></td>' +
        '<td>' + esc(o.budget || '—') + '</td>' +
        '<td><label><span class="sr-only">وضعیت سفارش ' + esc(o.code) + '</span><select class="status-select" data-change="order-status" data-id="' + esc(o.id) + '">' +
          optionsHtml(Object.keys(ORDER_STATUS).map(function (k) { return { id: k, label: ORDER_STATUS[k].label }; }), o.status) + '</select></label></td>' +
        '<td>' + (o.priority === 'high' ? '<span class="badge badge-danger">فوری</span>' : o.priority === 'low' ? '<span class="badge">کم</span>' : '<span class="badge">عادی</span>') + '</td>' +
        '<td><span class="cell-main" style="font-weight:600">' + esc(U.timeAgo(o.createdAt)) + '</span><span class="cell-sub">' + esc(U.formatDateTime(o.createdAt)) + '</span></td>' +
        '<td><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-action="order-view" data-id="' + esc(o.id) + '">' + U.icon('eye', 14) + ' جزئیات</button>' +
          '<button type="button" class="icon-btn is-danger" data-action="order-delete" data-id="' + esc(o.id) + '" aria-label="حذف سفارش ' + esc(o.code) + '" title="حذف">' + U.icon('trash', 15) + '</button></div></td>' +
      '</tr>';
    });
    html += '</tbody></table></div></div>';
    return html;
  }

  /* ---------- پیام‌ها ---------- */
  function renderMessages() {
    var q = state.search.trim().toLowerCase();
    var f = state.filters.messages.status;
    var rows = state.data.messages.filter(function (m) {
      if (f !== 'all' && m.status !== f) return false;
      if (!q) return true;
      return [m.name, m.contact, m.subject, m.message].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var html = '<div class="crm-head"><div><h1>پیام‌های تماس</h1><p>پیام‌های دریافتی از فرم تماس سایت</p></div>' +
      '<div class="crm-head-actions"><button type="button" class="btn btn-outline btn-sm" data-action="export-messages">' + U.icon('download', 15) + ' خروجی CSV</button></div></div>';
    html += '<div class="crm-toolbar"><div class="group"><label><span class="sr-only">فیلتر وضعیت پیام</span><select class="select" data-filter="messages:status" aria-label="فیلتر وضعیت پیام">' +
      optionsHtml([{ id: 'all', label: 'همه پیام‌ها' }].concat(Object.keys(MSG_STATUS).map(function (k) { return { id: k, label: MSG_STATUS[k].label }; })), f) + '</select></label></div>' +
      '<span class="result-count">' + U.toFa(rows.length) + ' پیام</span></div>';

    if (!rows.length) { html += '<div class="table-card">' + emptyBlock('پیامی یافت نشد', 'پیام‌های فرم تماس در این بخش نمایش داده می‌شوند.') + '</div>'; return html; }

    html += '<div class="message-list">' + rows.map(function (m) {
      var st = MSG_STATUS[m.status] || { label: m.status, badge: '' };
      return '<article class="message-card' + (m.status === 'new' ? ' is-new' : '') + '" aria-label="پیام از ' + esc(m.name) + '">' +
        '<div><div class="message-head"><strong>' + esc(m.name) + '</strong><span class="badge ' + st.badge + '">' + esc(st.label) + '</span><span class="badge">' + esc(m.subject || 'پیام') + '</span></div>' +
        '<p class="message-text">' + esc(m.message) + '</p>' +
        '<div class="message-meta"><span>' + U.icon('phone', 12) + esc(m.contact) + '</span><span>' + U.icon('clock', 12) + esc(U.formatDateTime(m.createdAt)) + '</span></div></div>' +
        '<div class="row-actions" style="flex-direction:column;align-items:stretch">' +
          '<label><span class="sr-only">تغییر وضعیت پیام ' + esc(m.name) + '</span><select class="status-select" data-change="msg-status" data-id="' + esc(m.id) + '">' +
            optionsHtml(Object.keys(MSG_STATUS).map(function (k) { return { id: k, label: MSG_STATUS[k].label }; }), m.status) + '</select></label>' +
          '<div style="display:flex;gap:6px"><button type="button" class="btn btn-outline btn-sm" data-action="msg-view" data-id="' + esc(m.id) + '">' + U.icon('eye', 14) + ' مشاهده</button>' +
          '<button type="button" class="icon-btn is-danger" data-action="msg-delete" data-id="' + esc(m.id) + '" aria-label="حذف پیام ' + esc(m.name) + '" title="حذف">' + U.icon('trash', 15) + '</button></div>' +
        '</div></article>';
    }).join('') + '</div>';
    return html;
  }

  /* ---------- اعضا ---------- */
  function renderMembers() {
    var q = state.search.trim().toLowerCase();
    var f = state.filters.members;
    var rows = state.data.members.filter(function (m) {
      if (f.status !== 'all' && m.status !== f.status) return false;
      if (f.interest !== 'all' && m.interest !== f.interest) return false;
      if (!q) return true;
      return [m.name, m.email, m.interest, sourceLabel(m.source)].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var sort = state.sort.members;
    rows = rows.slice().sort(function (a, b) {
      var va = a[sort.key], vb = b[sort.key];
      var dir = sort.dir === 'asc' ? 1 : -1;
      return String(va == null ? '' : va).localeCompare(String(vb == null ? '' : vb), 'fa') * dir;
    });
    function th(label, key) {
      var active = sort.key === key;
      return '<th scope="col" aria-sort="' + (active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') + '"><button type="button" class="sort-btn" data-sort-view="members" data-sort-key="' + key + '">' + esc(label) + '<span class="sort-ind" aria-hidden="true">' + (active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕') + '</span></button></th>';
    }
    var interests = [{ id: 'all', label: 'همه حوزه‌ها' }, { id: 'web', label: 'وب و اپلیکیشن' }, { id: 'game', label: 'UI/UX و بازی' }, { id: 'graphic', label: 'گرافیک و برندینگ' }, { id: 'art3d', label: 'سه‌بعدی و عکاسی' }, { id: 'all', label: 'همه حوزه‌ها (ثبت عمومی)' }];
    var interestOptions = [{ id: 'all', label: 'همه حوزه‌ها' }, { id: 'web', label: 'وب و اپلیکیشن' }, { id: 'game', label: 'UI/UX و بازی' }, { id: 'graphic', label: 'گرافیک و برندینگ' }, { id: 'art3d', label: 'سه‌بعدی و عکاسی' }];

    var html = '<div class="crm-head"><div><h1>اعضای ثبت‌نام‌شده</h1><p>مخاطبانی که در خبرنامه یا صفحه عضویت ثبت‌نام کرده‌اند</p></div>' +
      '<div class="crm-head-actions"><button type="button" class="btn btn-primary btn-sm" data-action="member-add">' + U.icon('plus', 15) + ' افزودن عضو</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="export-members">' + U.icon('download', 15) + ' خروجی CSV</button></div></div>';
    html += '<div class="crm-toolbar"><div class="group">' +
      '<label><span class="sr-only">فیلتر علاقه</span><select class="select" data-filter="members:interest" aria-label="فیلتر حوزه علاقه">' + optionsHtml(interestOptions, f.interest) + '</select></label>' +
      '<label><span class="sr-only">فیلتر وضعیت</span><select class="select" data-filter="members:status" aria-label="فیلتر وضعیت عضو">' + optionsHtml([{ id: 'all', label: 'همه وضعیت‌ها' }, { id: 'active', label: 'فعال' }, { id: 'unsubscribed', label: 'لغو عضویت' }], f.status) + '</select></label>' +
      '</div><span class="result-count">' + U.toFa(rows.length) + ' عضو</span></div>';

    html += '<div class="table-card"><div class="table-wrap"><table class="data-table"><caption>ستون‌ها با کلیک روی عنوان مرتب می‌شوند.</caption><thead><tr>' +
      th('نام', 'name') + th('ایمیل', 'email') + th('علاقه', 'interest') + th('منبع', 'source') + th('وضعیت', 'status') + th('تاریخ عضویت', 'createdAt') + '<th scope="col">عملیات</th></tr></thead><tbody>';
    if (!rows.length) html += '<tr><td colspan="7">' + emptyBlock('عضوی یافت نشد', 'اعضای خبرنامه در این بخش فهرست می‌شوند.') + '</td></tr>';
    else rows.forEach(function (m) {
      html += '<tr><td><span class="cell-main">' + esc(m.name) + '</span></td><td><span dir="ltr">' + esc(m.email) + '</span></td>' +
        '<td><span class="badge">' + esc(m.interest === 'all' ? 'همه حوزه‌ها' : (interestOptions.filter(function (i) { return i.id === m.interest; })[0] || {}).label || m.interest) + '</span></td>' +
        '<td>' + esc(sourceLabel(m.source)) + '</td>' +
        '<td><label><span class="sr-only">وضعیت ' + esc(m.name) + '</span><select class="status-select" data-change="member-status" data-id="' + esc(m.id) + '">' + optionsHtml([{ id: 'active', label: 'فعال' }, { id: 'unsubscribed', label: 'لغو عضویت' }], m.status) + '</select></label></td>' +
        '<td><span class="cell-main" style="font-weight:600">' + esc(U.formatDate(m.createdAt)) + '</span><span class="cell-sub">' + esc(U.timeAgo(m.createdAt)) + '</span></td>' +
        '<td><div class="row-actions"><button type="button" class="icon-btn" data-action="member-edit" data-id="' + esc(m.id) + '" aria-label="ویرایش ' + esc(m.name) + '" title="ویرایش">' + U.icon('edit', 15) + '</button>' +
        '<button type="button" class="icon-btn is-danger" data-action="member-delete" data-id="' + esc(m.id) + '" aria-label="حذف ' + esc(m.name) + '" title="حذف">' + U.icon('trash', 15) + '</button></div></td></tr>';
    });
    html += '</tbody></table></div></div>';
    return html;
  }

  /* ---------- فروش ---------- */
  function renderSales() {
    var q = state.search.trim().toLowerCase();
    var f = state.filters.sales.status;
    var rows = state.data.sales.filter(function (s) {
      if (f !== 'all' && s.status !== f) return false;
      if (!q) return true;
      return [s.customer, s.service, s.note, s.method].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var sort = state.sort.sales;
    rows = rows.slice().sort(function (a, b) {
      var va = a[sort.key], vb = b[sort.key];
      var dir = sort.dir === 'asc' ? 1 : -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va == null ? '' : va).localeCompare(String(vb == null ? '' : vb), 'fa') * dir;
    });
    function th(label, key) {
      var active = sort.key === key;
      return '<th scope="col" aria-sort="' + (active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') + '"><button type="button" class="sort-btn" data-sort-view="sales" data-sort-key="' + key + '">' + esc(label) + '<span class="sort-ind" aria-hidden="true">' + (active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕') + '</span></button></th>';
    }
    var paid = rows.filter(function (s) { return s.status === 'paid'; });
    var paidSum = paid.reduce(function (sum, s) { return sum + (Number(s.amount) || 0); }, 0);
    var pendingSum = rows.filter(function (s) { return s.status === 'pending'; }).reduce(function (sum, s) { return sum + (Number(s.amount) || 0); }, 0);

    var html = '<div class="crm-head"><div><h1>فروش و درآمد</h1><p>ثبت فاکتورها، وضعیت تسویه و گزارش درآمد</p></div>' +
      '<div class="crm-head-actions"><button type="button" class="btn btn-primary btn-sm" data-action="sale-add">' + U.icon('plus', 15) + ' ثبت فروش</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="export-sales">' + U.icon('download', 15) + ' خروجی CSV</button></div></div>';

    html += '<div class="kpi-grid">' +
      kpi('فروش تسویه‌شده', compactToman(paidSum), 'wallet', U.toFa(paid.length) + ' فاکتور') +
      kpi('در انتظار تسویه', compactToman(pendingSum), 'clock', U.toFa(rows.filter(function (s) { return s.status === 'pending'; }).length) + ' فاکتور') +
      kpi('میانگین هر فروش', paid.length ? compactToman(paidSum / paid.length) : '—', 'chart', 'فاکتورهای تسویه‌شده') +
      kpi('تعداد فروش‌ها', U.formatNumber(rows.length), 'sparkles', 'در فیلتر فعلی') +
    '</div>';

    html += '<div class="crm-toolbar"><div class="group"><label><span class="sr-only">فیلتر وضعیت فروش</span><select class="select" data-filter="sales:status" aria-label="فیلتر وضعیت فروش">' +
      optionsHtml([{ id: 'all', label: 'همه فروش‌ها' }, { id: 'paid', label: 'تسویه‌شده' }, { id: 'pending', label: 'در انتظار' }], f) + '</select></label></div>' +
      '<span class="result-count">' + U.toFa(rows.length) + ' مورد · مجموع: ' + esc(U.formatToman(paidSum + pendingSum)) + '</span></div>';

    html += '<div class="table-card"><div class="table-wrap"><table class="data-table"><thead><tr>' +
      th('مشتری', 'customer') + th('خدمت', 'service') + th('مبلغ', 'amount') + th('وضعیت', 'status') + th('روش پرداخت', 'method') + th('تاریخ', 'date') + '<th scope="col">عملیات</th></tr></thead><tbody>';
    if (!rows.length) html += '<tr><td colspan="7">' + emptyBlock('فروشی ثبت نشده است', 'با دکمه «ثبت فروش» اولین فاکتور را اضافه کنید.') + '</td></tr>';
    else rows.forEach(function (s) {
      html += '<tr><td><span class="cell-main">' + esc(s.customer) + '</span>' + (s.note ? '<span class="cell-sub" title="' + esc(s.note) + '">' + esc(s.note) + '</span>' : '') + '</td>' +
        '<td>' + esc(s.service || '—') + '</td><td><span class="cell-main">' + esc(U.formatToman(s.amount)) + '</span></td>' +
        '<td><label><span class="sr-only">وضعیت فروش ' + esc(s.customer) + '</span><select class="status-select" data-change="sale-status" data-id="' + esc(s.id) + '">' + optionsHtml([{ id: 'paid', label: 'تسویه‌شده' }, { id: 'pending', label: 'در انتظار' }], s.status) + '</select></label></td>' +
        '<td>' + esc(s.method || '—') + '</td><td><span class="cell-main" style="font-weight:600">' + esc(U.formatDate(s.date)) + '</span></td>' +
        '<td><div class="row-actions"><button type="button" class="icon-btn" data-action="sale-edit" data-id="' + esc(s.id) + '" aria-label="ویرایش فروش ' + esc(s.customer) + '" title="ویرایش">' + U.icon('edit', 15) + '</button>' +
        '<button type="button" class="icon-btn is-danger" data-action="sale-delete" data-id="' + esc(s.id) + '" aria-label="حذف فروش ' + esc(s.customer) + '" title="حذف">' + U.icon('trash', 15) + '</button></div></td></tr>';
    });
    html += '</tbody></table></div></div>';
    return html;
  }

  /* ---------- بازدیدکنندگان ---------- */
  function renderVisitors() {
    var q = state.search.trim().toLowerCase();
    var filter = state.filters.visitors.identified;
    var sort = state.sort.visitors;
    var rows = state.d.visitors.filter(function (v) {
      if (filter === 'known' && !v.identity) return false;
      if (filter === 'anon' && v.identity) return false;
      if (!q) return true;
      return [v.id, v.identity && v.identity.name, v.identity && v.identity.contact].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    rows = rows.slice().sort(function (a, b) {
      var dir = sort.dir === 'asc' ? 1 : -1;
      if (sort.key === 'eventCount') return (a.eventCount - b.eventCount) * dir;
      return String(a[sort.key] || '').localeCompare(String(b[sort.key] || '')) * dir;
    });
    function th(label, key) {
      var active = sort.key === key;
      return '<th scope="col" aria-sort="' + (active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') + '"><button type="button" class="sort-btn" data-sort-view="visitors" data-sort-key="' + key + '">' + esc(label) + '<span class="sort-ind" aria-hidden="true">' + (active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕') + '</span></button></th>';
    }
    var known = state.d.visitors.filter(function (v) { return v.identity; }).length;

    var html = '<div class="crm-head"><div><h1>رفتار بازدیدکنندگان</h1><p>هر مخاطب چه صفحاتی را دید، به چه محتوایی علاقه داشت و مسیر پیمایش او چه بود.</p></div>' +
      '<div class="crm-head-actions">' + rangeSelect() + '<button type="button" class="btn btn-outline btn-sm" data-action="export-visitors">' + U.icon('download', 15) + ' خروجی CSV</button></div></div>';
    html += '<div class="crm-toolbar"><div class="group"><label><span class="sr-only">فیلتر نوع بازدیدکننده</span><select class="select" data-filter="visitors:identified" aria-label="فیلتر بازدیدکننده">' +
      optionsHtml([{ id: 'all', label: 'همه بازدیدکنندگان' }, { id: 'known', label: 'شناسایی‌شده' }, { id: 'anon', label: 'ناشناس' }], filter) + '</select></label></div>' +
      '<span class="result-count">' + U.toFa(rows.length) + ' بازدیدکننده · ' + U.toFa(known) + ' شناسایی‌شده</span></div>';

    html += '<div class="table-card"><div class="table-wrap"><table class="data-table"><caption>برای مشاهده مسیر کامل پیمایش روی دکمه «مسیر» کلیک کنید.</caption><thead><tr>' +
      '<th scope="col">بازدیدکننده</th><th scope="col">وضعیت</th>' + th('رویدادها', 'eventCount') + '<th scope="col">علاقه اصلی</th>' + th('آخرین بازدید', 'lastSeen') + '<th scope="col">مسیر</th></tr></thead><tbody>';
    if (!rows.length) html += '<tr><td colspan="6">' + emptyBlock('بازدیدکننده‌ای یافت نشد', 'با بازدید مخاطبان از سایت، رفتار آن‌ها اینجا ثبت می‌شود.') + '</td></tr>';
    else rows.forEach(function (v) {
      var name = v.identity ? v.identity.name : 'بازدیدکننده ' + shortId(v.id);
      var sub = v.identity ? (v.identity.kind + ' · ' + v.identity.contact) : 'شناسه: ' + shortId(v.id);
      var pagesSeen = Object.keys(v.pages).map(function (p) { return PAGE_LABELS[p] || p; }).join('، ') || '—';
      var interest = v.topProject ? titleOf(v.topProject) : (v.topArticle ? titleOf(v.topArticle) : (v.topService ? titleOf(v.topService) : (v.topCategory || '—')));
      html += '<tr><td><span class="cell-main">' + esc(name) + '</span><span class="cell-sub">' + esc(sub) + '</span></td>' +
        '<td>' + (v.identity ? '<span class="badge badge-accent">شناسایی‌شده</span>' : '<span class="badge">ناشناس</span>') + '</td>' +
        '<td><span class="cell-main">' + U.toFa(v.eventCount) + '</span><span class="cell-sub">' + esc(pagesSeen) + '</span></td>' +
        '<td><span class="cell-main" style="font-weight:600">' + esc(interest) + '</span></td>' +
        '<td><span class="cell-main" style="font-weight:600">' + esc(U.timeAgo(v.lastSeen)) + '</span><span class="cell-sub">' + esc(U.formatDateTime(v.lastSeen)) + '</span></td>' +
        '<td><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" data-action="view-visitor" data-id="' + esc(v.id) + '">' + U.icon('route', 14) + ' مسیر</button></div></td></tr>';
    });
    html += '</tbody></table></div></div>';
    return html;
  }

  /* ======================================================================
     مودال‌ها و فرم‌ها
     ====================================================================== */
  function serviceOptions() {
    return ['طراحی وب‌سایت / وب‌اپلیکیشن', 'طراحی UI/UX و دیزاین سیستم', 'طراحی UI بازی و دارایی تعاملی', 'طراحی گرافیک، هویت بصری و بنر', 'عکاسی، روتوش و مدل‌سازی سه‌بعدی', 'مشاوره و همکاری تیمی'];
  }

  function openLeadForm(lead) {
    var editing = !!lead;
    openFormModal({
      title: editing ? 'ویرایش سرنخ' : 'افزودن سرنخ جدید',
      submitLabel: editing ? 'ذخیره تغییرات' : 'افزودن سرنخ',
      values: lead || { name: '', contact: '', service: serviceOptions()[0], status: 'new', value: '', source: 'manual', note: '' },
      fields: [
        { name: 'name', label: 'نام مشتری', required: true },
        { name: 'contact', label: 'تماس (موبایل / ایمیل / آیدی)', ltr: true },
        { name: 'service', label: 'خدمت مورد نیاز', type: 'select', options: serviceOptions() },
        { name: 'status', label: 'مرحله قیف', type: 'select', options: Object.keys(LEAD_STATUS).map(function (k) { return { id: k, label: LEAD_STATUS[k].label }; }) },
        { name: 'value', label: 'ارزش تقریبی (تومان)', type: 'number' },
        { name: 'source', label: 'منبع', type: 'select', options: Object.keys(SOURCES).map(function (k) { return { id: k, label: SOURCES[k] }; }) },
        { name: 'note', label: 'یادداشت پیگیری', type: 'textarea', rows: 3, full: true }
      ],
      onSubmit: function (data) {
        var req = editing ? AJ.api.put('/api/crm/leads/' + encodeURIComponent(lead.id), data) : AJ.api.post('/api/crm/leads', data);
        return req.then(function () { U.toast(editing ? 'سرنخ ویرایش شد' : 'سرنخ جدید افزوده شد', 'success'); return reload(); });
      }
    });
  }

  function openSaleForm(sale, lead) {
    var editing = !!sale;
    var values = sale || {
      customer: lead ? lead.name : '', service: lead ? lead.service : serviceOptions()[0], amount: lead && lead.value ? lead.value : '',
      status: 'paid', method: PAY_METHODS[0], date: toDateInput(new Date().toISOString()), note: lead ? 'تبدیل از سرنخ: ' + (lead.note || '') : ''
    };
    openFormModal({
      title: editing ? 'ویرایش فروش' : 'ثبت فروش جدید',
      submitLabel: editing ? 'ذخیره تغییرات' : 'ثبت فروش',
      values: values,
      fields: [
        { name: 'customer', label: 'نام مشتری', required: true },
        { name: 'service', label: 'خدمت', type: 'select', options: serviceOptions() },
        { name: 'amount', label: 'مبلغ (تومان)', type: 'number', required: true },
        { name: 'status', label: 'وضعیت پرداخت', type: 'select', options: [{ id: 'paid', label: 'تسویه‌شده' }, { id: 'pending', label: 'در انتظار' }] },
        { name: 'method', label: 'روش پرداخت', type: 'select', options: PAY_METHODS },
        { name: 'date', label: 'تاریخ فروش', type: 'date' },
        { name: 'note', label: 'توضیحات', type: 'textarea', rows: 2, full: true }
      ],
      onSubmit: function (data) {
        var payload = { customer: data.customer, service: data.service, amount: data.amount, status: data.status, method: data.method, date: fromDateInput(data.date), note: data.note };
        var req = editing ? AJ.api.put('/api/crm/sales/' + encodeURIComponent(sale.id), payload) : AJ.api.post('/api/crm/sales', Object.assign({ leadId: lead ? lead.id : '', orderId: lead ? (lead.orderId || '') : '' }, payload));
        return req.then(function () {
          if (!editing && lead) return AJ.api.put('/api/crm/leads/' + encodeURIComponent(lead.id), { status: 'won', value: data.amount });
        }).then(function () {
          U.toast(editing ? 'فروش ویرایش شد' : 'فروش جدید ثبت شد', 'success');
          return reload();
        });
      }
    });
  }

  function openMemberForm(member) {
    var editing = !!member;
    openFormModal({
      title: editing ? 'ویرایش عضو' : 'افزودن عضو جدید',
      submitLabel: editing ? 'ذخیره تغییرات' : 'افزودن عضو',
      values: member || { name: '', email: '', interest: 'all', status: 'active', source: 'manual' },
      fields: [
        { name: 'name', label: 'نام و نام خانوادگی', required: true },
        { name: 'email', label: 'ایمیل', type: 'email', required: true, ltr: true },
        { name: 'interest', label: 'حوزه مورد علاقه', type: 'select', options: [{ id: 'all', label: 'همه حوزه‌ها' }, { id: 'web', label: 'وب و اپلیکیشن' }, { id: 'game', label: 'UI/UX و بازی' }, { id: 'graphic', label: 'گرافیک و برندینگ' }, { id: 'art3d', label: 'سه‌بعدی و عکاسی' }] },
        { name: 'status', label: 'وضعیت', type: 'select', options: [{ id: 'active', label: 'فعال' }, { id: 'unsubscribed', label: 'لغو عضویت' }] },
        { name: 'source', label: 'منبع عضویت', type: 'select', options: Object.keys(SOURCES).map(function (k) { return { id: k, label: SOURCES[k] }; }) }
      ],
      onSubmit: function (data) {
        data.email = data.email.toLowerCase();
        var req = editing ? AJ.api.put('/api/crm/members/' + encodeURIComponent(member.id), data) : AJ.api.post('/api/crm/members', data);
        return req.then(function () { U.toast(editing ? 'عضو ویرایش شد' : 'عضو جدید افزوده شد', 'success'); return reload(); });
      }
    });
  }

  function openOrderModal(id) {
    var o = state.data.orders.filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var body = '<div class="modal-form">' +
      '<div class="modal-meta"><span class="order-code">' + esc(o.code) + '</span><span class="badge ' + (ORDER_STATUS[o.status] || {}).badge + '">' + esc((ORDER_STATUS[o.status] || {}).label || o.status) + '</span>' +
      '<span class="badge">' + esc(ORDER_PRIORITY[o.priority] || o.priority) + '</span></div>' +
      '<div class="visitor-meta-grid">' +
        '<div class="meta-tile"><span>مشتری</span><strong>' + esc(o.name) + '</strong></div>' +
        '<div class="meta-tile"><span>راه ارتباطی</span><strong dir="ltr" style="text-align:right">' + esc(o.contact) + '</strong></div>' +
        '<div class="meta-tile"><span>خدمت</span><strong>' + esc(o.service || '—') + '</strong></div>' +
        '<div class="meta-tile"><span>بودجه</span><strong>' + esc(o.budget || '—') + '</strong></div>' +
        '<div class="meta-tile"><span>زمان‌بندی</span><strong>' + esc(o.timeline || '—') + '</strong></div>' +
        '<div class="meta-tile"><span>تاریخ ثبت</span><strong>' + esc(U.formatDateTime(o.createdAt)) + '</strong></div>' +
      '</div>' +
      '<div><h4 style="font-size:var(--fs-sm);font-weight:800;color:var(--accent);margin-bottom:6px">توضیحات مشتری</h4>' +
      '<p style="background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:14px;line-height:2;white-space:pre-wrap">' + esc(o.description) + '</p></div>' +
      '<div class="field"><label for="orderModalStatus">وضعیت سفارش</label><select class="select" id="orderModalStatus">' + optionsHtml(Object.keys(ORDER_STATUS).map(function (k) { return { id: k, label: ORDER_STATUS[k].label }; }), o.status) + '</select></div>' +
      '<div class="field"><label for="orderModalPriority">اولویت</label><select class="select" id="orderModalPriority">' + optionsHtml(Object.keys(ORDER_PRIORITY).map(function (k) { return { id: k, label: ORDER_PRIORITY[k] }; }), o.priority) + '</select></div>' +
      '<div class="field"><label for="orderModalNote">یادداشت داخلی</label><textarea class="textarea" id="orderModalNote" rows="3">' + esc(o.adminNote || '') + '</textarea></div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-copy="' + esc(o.contact) + '">کپی تماس</button>' +
      '<button type="button" class="btn btn-ghost" data-order-modal-close>بستن</button>' +
      '<button type="button" class="btn btn-primary" data-order-save="' + esc(o.id) + '">ذخیره تغییرات</button></div></div>';
    var dialog = openModal('سفارش ' + o.code, body, { initialFocus: modalEl.querySelector('#orderModalStatus') });
    modalEl.querySelector('[data-order-modal-close]').addEventListener('click', function () { dialog.close(); });
    modalEl.querySelector('[data-order-save]').addEventListener('click', function (e) {
      var btn = e.currentTarget;
      btn.disabled = true;
      var patch = { status: modalEl.querySelector('#orderModalStatus').value, priority: modalEl.querySelector('#orderModalPriority').value, adminNote: modalEl.querySelector('#orderModalNote').value };
      AJ.api.put('/api/crm/orders/' + encodeURIComponent(o.id), patch).then(function () {
        U.toast('سفارش به‌روزرسانی شد', 'success');
        dialog.close();
        reload();
      }).catch(function (err) { btn.disabled = false; handleError(err); });
    });
  }

  function openMessageModal(id) {
    var m = state.data.messages.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    var st = MSG_STATUS[m.status] || { label: m.status, badge: '' };
    var body = '<div class="modal-form">' +
      '<div class="modal-meta"><span class="badge ' + st.badge + '">' + esc(st.label) + '</span><span class="badge">' + esc(m.subject || 'پیام') + '</span></div>' +
      '<div class="visitor-meta-grid">' +
        '<div class="meta-tile"><span>فرستنده</span><strong>' + esc(m.name) + '</strong></div>' +
        '<div class="meta-tile"><span>راه ارتباطی</span><strong dir="ltr" style="text-align:right">' + esc(m.contact) + '</strong></div>' +
        '<div class="meta-tile"><span>تاریخ دریافت</span><strong>' + esc(U.formatDateTime(m.createdAt)) + '</strong></div>' +
        '<div class="meta-tile"><span>موضوع</span><strong>' + esc(m.subject || '—') + '</strong></div>' +
      '</div>' +
      '<div><h4 style="font-size:var(--fs-sm);font-weight:800;color:var(--accent);margin-bottom:6px">متن پیام</h4>' +
      '<p style="background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:14px;line-height:2;white-space:pre-wrap">' + esc(m.message) + '</p></div>' +
      '<div class="field"><label for="msgModalStatus">تغییر وضعیت</label><select class="select" id="msgModalStatus">' + optionsHtml(Object.keys(MSG_STATUS).map(function (k) { return { id: k, label: MSG_STATUS[k].label }; }), m.status) + '</select></div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-copy="' + esc(m.contact) + '">کپی اطلاعات تماس</button>' +
      '<button type="button" class="btn btn-primary" data-msg-modal-close>بستن</button></div></div>';
    var dialog = openModal('پیام از ' + m.name, body, { initialFocus: modalEl.querySelector('#msgModalStatus') });
    modalEl.querySelector('[data-msg-modal-close]').addEventListener('click', function () { dialog.close(); });
    modalEl.querySelector('#msgModalStatus').addEventListener('change', function (e) {
      AJ.api.put('/api/crm/messages/' + encodeURIComponent(id), { status: e.target.value }).then(function () {
        U.toast('وضعیت پیام به‌روزرسانی شد', 'success');
        reload();
      }).catch(handleError);
    });
  }

  /* ---------- کشوی بازدیدکننده ---------- */
  function openVisitorDrawer(id) {
    var v = state.d.visitorMap[id];
    if (!v) return;
    var name = v.identity ? v.identity.name : 'بازدیدکننده ' + shortId(v.id);
    document.getElementById('visitorDrawerTitle').textContent = name;
    document.getElementById('visitorDrawerSub').textContent = v.identity ? (v.identity.kind + ' · ' + v.identity.contact) : 'شناسه ناشناس: ' + v.id;

    var body = '<div class="visitor-meta-grid">' +
      '<div class="meta-tile"><span>اولین بازدید</span><strong>' + esc(U.formatDate(v.firstSeen)) + '</strong></div>' +
      '<div class="meta-tile"><span>آخرین بازدید</span><strong>' + esc(U.timeAgo(v.lastSeen)) + '</strong></div>' +
      '<div class="meta-tile"><span>تعداد نشست‌ها</span><strong>' + U.toFa(v.sessionCount) + '</strong></div>' +
      '<div class="meta-tile"><span>تعداد رویدادها</span><strong>' + U.toFa(v.eventCount) + '</strong></div>' +
    '</div>';

    var pages = Object.keys(v.pages).sort(function (a, b) { return v.pages[b] - v.pages[a]; });
    body += '<div class="drawer-section"><h3>' + U.icon('home', 15) + ' صفحات بازدیدشده</h3>' +
      (pages.length ? '<div class="modal-meta">' + pages.map(function (p) { return '<span class="badge badge-accent">' + esc(PAGE_LABELS[p] || p) + ' · ' + U.toFa(v.pages[p]) + '</span>'; }).join('') + '</div>' : '<p class="cell-sub">ثبت نشده است.</p>') + '</div>';

    var sections = Object.keys(v.sections).sort(function (a, b) { return v.sections[b] - v.sections[a]; });
    body += '<div class="drawer-section"><h3>' + U.icon('layout', 15) + ' بخش‌های دیده‌شده</h3>' +
      (sections.length ? '<div class="hbars">' + sections.map(function (s) {
        var dwellSec = Math.round((v.dwell[s] || 0) / 1000);
        return '<div class="hbar-row"><span class="hbar-label">' + esc(SECTION_LABELS[s] || s) + '</span><span class="hbar-value">' + U.toFa(v.sections[s]) + ' بازدید' + (dwellSec ? ' · ' + U.toFa(dwellSec) + ' ثانیه' : '') + '</span>' +
          '<span class="hbar-track" aria-hidden="true"><span class="hbar-fill" style="width:' + Math.min(100, v.sections[s] * 25) + '%"></span></span></div>';
      }).join('') + '</div>' : '<p class="cell-sub">هنوز بخشی ثبت نشده است.</p>') + '</div>';

    var content = [];
    Object.keys(v.projects).forEach(function (s) { content.push('<span class="badge badge-accent">نمونه‌کار: ' + esc(titleOf(s)) + ' · ' + U.toFa(v.projects[s]) + '</span>'); });
    Object.keys(v.articles).forEach(function (s) { content.push('<span class="badge badge-gold">مقاله: ' + esc(titleOf(s)) + ' · ' + U.toFa(v.articles[s]) + '</span>'); });
    Object.keys(v.services).forEach(function (s) { content.push('<span class="badge badge-info">خدمت: ' + esc(titleOf(s)) + ' · ' + U.toFa(v.services[s]) + '</span>'); });
    body += '<div class="drawer-section"><h3>' + U.icon('sparkles', 15) + ' محتوای مورد علاقه</h3>' +
      (content.length ? '<div class="modal-meta">' + content.join('') + '</div>' : '<p class="cell-sub">هنوز محتوایی را باز نکرده است.</p>') + '</div>';

    if (v.keys.contact || v.keys.member || v.keys.order) {
      body += '<div class="drawer-section"><h3>' + U.icon('target', 15) + ' اقدامات کلیدی</h3><div class="modal-meta">' +
        (v.keys.order ? '<span class="badge badge-accent">ثبت سفارش</span>' : '') +
        (v.keys.contact ? '<span class="badge badge-info">ارسال پیام تماس</span>' : '') +
        (v.keys.member ? '<span class="badge badge-gold">عضویت در خبرنامه</span>' : '') + '</div></div>';
    }

    var journey = v.events.slice().reverse();
    body += '<div class="drawer-section"><h3>' + U.icon('route', 15) + ' مسیر پیمایش (' + U.toFa(journey.length) + ' رویداد)</h3><div class="journey">' +
      journey.map(function (ev) {
        return '<div class="journey-item"><span class="journey-dot' + (isKeyEvent(ev) ? ' is-key' : '') + '" aria-hidden="true">' + U.icon(eventIcon(ev.type), 14) + '</span>' +
          '<div class="journey-content"><strong>' + esc(eventLabel(ev)) + '</strong><span>' + esc(U.formatDateTime(ev.ts)) + '</span></div></div>';
      }).join('') + '</div></div>';

    document.getElementById('visitorDrawerBody').innerHTML = body;
    if (state.drawer) { try { state.drawer.close(); } catch (e) { /* */ } }
    state.drawer = U.openModal(drawerBackdrop, { initialFocus: document.getElementById('closeVisitorDrawer'), onClose: function () { state.drawer = null; } });
  }

  /* ======================================================================
     خروجی CSV
     ====================================================================== */
  function exportCsv(view) {
    var rows = [], headers = [], name = view;
    if (view === 'orders') {
      headers = ['کد', 'مشتری', 'تماس', 'خدمت', 'بودجه', 'زمان‌بندی', 'وضعیت', 'اولویت', 'یادداشت', 'تاریخ'];
      rows = state.data.orders.map(function (o) { return [o.code, o.name, o.contact, o.service, o.budget, o.timeline, (ORDER_STATUS[o.status] || {}).label || o.status, ORDER_PRIORITY[o.priority] || o.priority, o.adminNote, o.createdAt]; });
    } else if (view === 'leads') {
      headers = ['نام', 'تماس', 'خدمت', 'مرحله', 'ارزش', 'منبع', 'یادداشت', 'تاریخ'];
      rows = state.data.leads.map(function (l) { return [l.name, l.contact, l.service, (LEAD_STATUS[l.status] || {}).label || l.status, l.value, sourceLabel(l.source), l.note, l.createdAt]; });
    } else if (view === 'messages') {
      headers = ['نام', 'تماس', 'موضوع', 'پیام', 'وضعیت', 'تاریخ'];
      rows = state.data.messages.map(function (m) { return [m.name, m.contact, m.subject, m.message, (MSG_STATUS[m.status] || {}).label || m.status, m.createdAt]; });
    } else if (view === 'members') {
      headers = ['نام', 'ایمیل', 'علاقه', 'منبع', 'وضعیت', 'تاریخ عضویت'];
      rows = state.data.members.map(function (m) { return [m.name, m.email, m.interest, sourceLabel(m.source), (MEMBER_STATUS[m.status] || {}).label || m.status, m.createdAt]; });
    } else if (view === 'sales') {
      headers = ['مشتری', 'خدمت', 'مبلغ', 'وضعیت', 'روش پرداخت', 'تاریخ', 'توضیحات'];
      rows = state.data.sales.map(function (s) { return [s.customer, s.service, s.amount, (SALE_STATUS[s.status] || {}).label || s.status, s.method, s.date, s.note]; });
    } else if (view === 'visitors') {
      headers = ['شناسه', 'نام', 'تماس', 'رویدادها', 'نشست‌ها', 'صفحات', 'علاقه اصلی', 'اولین بازدید', 'آخرین بازدید'];
      rows = state.d.visitors.map(function (v) {
        var interest = v.topProject ? titleOf(v.topProject) : (v.topArticle ? titleOf(v.topArticle) : (v.topService ? titleOf(v.topService) : v.topCategory));
        return [v.id, v.identity ? v.identity.name : '', v.identity ? v.identity.contact : '', v.eventCount, v.sessionCount, Object.keys(v.pages).map(function (p) { return PAGE_LABELS[p] || p; }).join(' | '), interest, v.firstSeen, v.lastSeen];
      });
    }
    if (!rows.length) { U.toast('داده‌ای برای خروجی وجود ندارد', 'error'); return; }
    U.downloadFile('crm-' + name + '-' + U.dayKey(new Date()) + '.csv', U.toCSV(rows, headers), 'text/csv');
    U.toast('فایل CSV دانلود شد', 'success');
  }

  /* ======================================================================
     رندر، رویدادها و راه‌اندازی
     ====================================================================== */
  var VIEWS = { dashboard: renderDashboard, leads: renderLeads, orders: renderOrders, messages: renderMessages, members: renderMembers, sales: renderSales, visitors: renderVisitors };

  function updateCounts() {
    var d = state.data;
    var map = {
      leads: d.leads.filter(function (l) { return l.status !== 'won' && l.status !== 'lost'; }).length,
      orders: d.orders.filter(function (o) { return o.status === 'new'; }).length,
      messages: d.messages.filter(function (m) { return m.status === 'new'; }).length,
      members: d.members.filter(function (m) { return m.status === 'active'; }).length,
      sales: d.sales.length,
      visitors: state.d ? state.d.visitors.length : 0
    };
    Object.keys(map).forEach(function (k) {
      var el = document.querySelector('[data-count="' + k + '"]');
      if (el) el.textContent = U.toFa(map[k]);
    });
  }

  function render() {
    computeDerived();
    updateCounts();
    U.$$('.crm-tab').forEach(function (tab) {
      tab.setAttribute('aria-selected', String(tab.getAttribute('data-view') === state.view));
    });
    contentEl.innerHTML = (VIEWS[state.view] || renderDashboard)();
  }

  function reload(silent) {
    return AJ.api.get('/api/crm/state').then(function (res) {
      state.data = res.data;
      render();
      if (silent) U.toast('داده‌ها به‌روزرسانی شد', 'success');
    }).catch(handleError);
  }

  function loadAll(silent) {
    return Promise.all([
      AJ.api.get('/api/crm/state'),
      AJ.api.public.projects(),
      AJ.api.public.services(),
      AJ.api.public.articles({ limit: 50 })
    ]).then(function (res) {
      state.data = res[0].data;
      state.titles = {};
      (res[1].data || []).forEach(function (p) { state.titles[p.slug] = p.title; });
      (res[2].data || []).forEach(function (s) { state.titles[s.slug] = s.title; });
      ((res[3].data && res[3].data.items) || []).forEach(function (a) { state.titles[a.slug] = a.title; });
      render();
      if (silent) U.toast('داده‌ها به‌روزرسانی شد', 'success');
    }).catch(handleError);
  }

  function bindEvents() {
    U.$$('.crm-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        state.view = tab.getAttribute('data-view');
        state.search = '';
        render();
        window.scrollTo(0, 0);
      });
    });

    contentEl.addEventListener('click', function (e) {
      var jump = e.target.closest('[data-view-jump]');
      if (jump) {
        state.view = jump.getAttribute('data-view-jump');
        render();
        return;
      }
      var sortBtn = e.target.closest('[data-sort-view]');
      if (sortBtn) {
        var view = sortBtn.getAttribute('data-sort-view');
        var key = sortBtn.getAttribute('data-sort-key');
        var cur = state.sort[view];
        if (cur.key === key) cur.dir = cur.dir === 'asc' ? 'desc' : 'asc';
        else state.sort[view] = { key: key, dir: key === 'createdAt' || key === 'date' || key === 'lastSeen' ? 'desc' : 'asc' };
        render();
        return;
      }
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id');
      if (action === 'view-visitor') openVisitorDrawer(id);
      else if (action === 'order-view') openOrderModal(id);
      else if (action === 'msg-view') openMessageModal(id);
      else if (action === 'lead-add') openLeadForm(null);
      else if (action === 'lead-edit') openLeadForm(state.data.leads.filter(function (x) { return x.id === id; })[0]);
      else if (action === 'lead-to-sale') {
        var lead = state.data.leads.filter(function (x) { return x.id === id; })[0];
        if (lead) openSaleForm(null, lead);
      }
      else if (action === 'sale-add') openSaleForm(null, null);
      else if (action === 'sale-edit') openSaleForm(state.data.sales.filter(function (x) { return x.id === id; })[0], null);
      else if (action === 'member-add') openMemberForm(null);
      else if (action === 'member-edit') openMemberForm(state.data.members.filter(function (x) { return x.id === id; })[0]);
      else if (action === 'lead-delete') {
        var ld = state.data.leads.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف سرنخ', 'آیا از حذف سرنخ «' + (ld ? ld.name : '') + '» مطمئن هستید؟', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/crm/leads/' + encodeURIComponent(id)).then(function () { U.toast('سرنخ حذف شد', 'success'); reload(); }).catch(handleError);
        });
      }
      else if (action === 'order-delete') {
        var od = state.data.orders.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف سفارش', 'سفارش ' + (od ? od.code : '') + ' حذف شود؟ این عملیات قابل بازگشت نیست.', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/crm/orders/' + encodeURIComponent(id)).then(function () { U.toast('سفارش حذف شد', 'success'); reload(); }).catch(handleError);
        });
      }
      else if (action === 'msg-delete') {
        var ms = state.data.messages.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف پیام', 'پیام «' + (ms ? ms.name : '') + '» حذف شود؟', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/crm/messages/' + encodeURIComponent(id)).then(function () { U.toast('پیام حذف شد', 'success'); reload(); }).catch(handleError);
        });
      }
      else if (action === 'member-delete') {
        var mb = state.data.members.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف عضو', 'عضو «' + (mb ? mb.name : '') + '» حذف شود؟', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/crm/members/' + encodeURIComponent(id)).then(function () { U.toast('عضو حذف شد', 'success'); reload(); }).catch(handleError);
        });
      }
      else if (action === 'sale-delete') {
        var sl = state.data.sales.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف فروش', 'فروش «' + (sl ? sl.customer : '') + '» حذف شود؟', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/crm/sales/' + encodeURIComponent(id)).then(function () { U.toast('فروش حذف شد', 'success'); reload(); }).catch(handleError);
        });
      }
      else if (action.indexOf('export-') === 0) exportCsv(action.replace('export-', ''));
    });

    contentEl.addEventListener('change', function (e) {
      var t = e.target;
      if (t.hasAttribute('data-range')) {
        state.range = t.value === 'all' ? 'all' : Number(t.value);
        render();
        return;
      }
      var filterKey = t.getAttribute('data-filter');
      if (filterKey) {
        var parts = filterKey.split(':');
        state.filters[parts[0]][parts[1]] = t.value;
        render();
        return;
      }
      var change = t.getAttribute('data-change');
      var id = t.getAttribute('data-id');
      if (!change || !id) return;
      var col = { 'lead-status': 'leads', 'order-status': 'orders', 'msg-status': 'messages', 'member-status': 'members', 'sale-status': 'sales' }[change];
      if (!col) return;
      var patch = { status: t.value };
      AJ.api.put('/api/crm/' + col + '/' + encodeURIComponent(id), patch).then(function () {
        U.toast('وضعیت به‌روزرسانی شد', 'success');
        reload();
      }).catch(function (err) { handleError(err); reload(); });
    });

    document.addEventListener('click', function (e) {
      var copyBtn = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (copyBtn) U.copyText(copyBtn.getAttribute('data-copy'));
    });

    document.getElementById('crmModalClose').addEventListener('click', function () { if (state.modal) state.modal.close(); });
    document.getElementById('closeVisitorDrawer').addEventListener('click', function () { if (state.drawer) state.drawer.close(); });
    document.getElementById('crmRefresh').addEventListener('click', function () { loadAll(true); });
    document.getElementById('crmLogout').addEventListener('click', function () {
      AJ.api.logout().then(function () { window.location.replace('/login'); }).catch(function () { window.location.replace('/login'); });
    });
  }

  /* ---------- تم ---------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    U.storage.set('aj_theme', theme);
    U.$$('[data-theme-toggle]').forEach(function (btn) {
      var isLight = theme === 'light';
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('aria-label', isLight ? 'تغییر به حالت تاریک' : 'تغییر به حالت روشن');
      btn.innerHTML = U.icon(isLight ? 'moon' : 'sun', 19);
    });
  }

  function initCrm() {
    contentEl = document.getElementById('crmContent');
    modalEl = document.getElementById('crmModal');
    modalTitleEl = document.getElementById('crmModalTitle');
    modalBodyEl = document.getElementById('crmModalBody');
    drawerBackdrop = document.getElementById('visitorDrawer');

    var user = AJ.api.user || { username: 'admin', displayName: 'مدیر سایت' };
    document.getElementById('crmUserName').textContent = user.displayName || 'مدیر سایت';

    var saved = U.storage.get('aj_theme', 'dark');
    applyTheme(saved === 'light' ? 'light' : 'dark');
    U.$$('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
      });
    });

    document.getElementById('crmLoading').hidden = true;
    document.getElementById('crmApp').hidden = false;
    bindEvents();
    loadAll(false);
  }

  function boot() {
    AJ.api.me().then(function () { initCrm(); }).catch(function () {
      window.location.replace('/login?next=/crm');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
