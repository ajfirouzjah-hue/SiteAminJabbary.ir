/* ==========================================================================
   پنل مدیریت محتوا (CMS) — نمونه‌کارها، مقالات، خدمات و تنظیمات سایت
   همه داده‌ها از API واقعی می‌آید؛ هیچ حالت نمایشی وجود ندارد.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var esc = U.escapeHtml;

  var ICON_OPTIONS = ['layout', 'monitor', 'gamepad', 'pen', 'camera', 'cube', 'calendar', 'book', 'globe', 'layers', 'briefcase', 'megaphone', 'sparkles', 'file', 'image', 'star', 'shield', 'settings', 'home', 'grid'];
  var CONTACT_ICONS = ['phone', 'send', 'instagram', 'linkedin', 'globe', 'mail', 'message'];
  var THEME_KEY = 'aj_theme';

  var state = {
    view: 'overview',
    search: '',
    overview: null,
    projects: [],
    articles: [],
    services: [],
    settings: {},
    settingsTab: 'site',
    modal: null
  };

  var modalEl, modalTitleEl, modalBodyEl, contentEl;

  /* ======================================================================
     کمکی‌ها
     ====================================================================== */
  function openModal(title, bodyHtml, opts) {
    opts = opts || {};
    modalTitleEl.textContent = title;
    modalBodyEl.innerHTML = bodyHtml;
    if (state.modal) { try { state.modal.close(); } catch (e) { /* بی‌اهمیت */ } }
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

  function handleError(err) {
    if (err && err.status === 401) { window.location.replace('/login?next=/admin'); return; }
    U.toast(err && err.message ? err.message : 'خطایی رخ داد', 'error');
  }

  function slugifyClient(text) {
    return String(text || '').trim().toLowerCase().replace(/[^\u0600-\u06FFa-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  }

  function fieldHtml(f, value) {
    var id = 'f_' + f.name;
    var val = value == null ? '' : String(value);
    var control;
    if (f.type === 'select') {
      control = '<select class="select" id="' + id + '" name="' + f.name + '">' + (f.options || []).map(function (o) {
        var v = typeof o === 'string' ? o : o.id;
        var l = typeof o === 'string' ? o : o.label;
        return '<option value="' + esc(v) + '"' + (String(v) === val ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('') + '</select>';
    } else if (f.type === 'textarea') {
      control = '<textarea class="textarea" id="' + id + '" name="' + f.name + '" rows="' + (f.rows || 3) + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(val) + '</textarea>';
    } else if (f.type === 'checkbox') {
      control = '<label class="check" style="margin-top:6px"><input type="checkbox" id="' + id + '" name="' + f.name + '"' + (val === '1' || val === 'true' ? ' checked' : '') + ' /><span>' + esc(f.hint || f.label) + '</span></label>';
    } else {
      control = '<input class="input" type="' + (f.type || 'text') + '" id="' + id + '" name="' + f.name + '" value="' + esc(val) + '" placeholder="' + esc(f.placeholder || '') + '"' + (f.ltr ? ' dir="ltr"' : '') + (f.type === 'number' ? ' min="0" step="' + (f.step || 1) + '"' : '') + ' />';
    }
    return '<div class="field' + (f.full ? ' full' : '') + '">' + (f.type === 'checkbox' ? '' : '<label for="' + id + '">' + esc(f.label) + '</label>') + control +
      (f.hint && f.type !== 'checkbox' ? '<span class="hint">' + esc(f.hint) + '</span>' : '') + '</div>';
  }

  function readField(form, name, type) {
    var el = form.querySelector('[name="' + name + '"]');
    if (!el) return '';
    if (type === 'checkbox') return el.checked;
    if (type === 'number') return Number(U.normalizeDigits(el.value).replace(/[^\d.-]/g, '')) || 0;
    return el.value.trim();
  }

  /* ---------- تکرارشونده‌ها (Repeater) ---------- */
  function repeaterRow(fields, item) {
    item = item || {};
    var cells = fields.map(function (f) {
      var val = item[f.key] == null ? '' : String(item[f.key]);
      if (f.type === 'select') {
        return '<select class="select" data-field="' + f.key + '" aria-label="' + esc(f.label) + '">' + (f.options || []).map(function (o) {
          return '<option value="' + esc(o.id) + '"' + (o.id === val ? ' selected' : '') + '>' + esc(o.label) + '</option>';
        }).join('') + '</select>';
      }
      return '<input class="input" type="' + (f.type || 'text') + '" data-field="' + f.key + '" value="' + esc(val) + '" placeholder="' + esc(f.label) + '" aria-label="' + esc(f.label) + '"' + (f.type === 'number' ? ' min="0" max="100"' : '') + ' />';
    }).join('');
    return '<div class="repeater-row">' + cells + '<button type="button" class="repeater-remove" data-rep-remove aria-label="حذف ردیف">' + U.icon('x', 15) + '</button></div>';
  }

  function repeaterHtml(id, fields, items) {
    items = Array.isArray(items) ? items : [];
    return '<div class="repeater" id="' + id + '" data-rep-fields="' + esc(JSON.stringify(fields)) + '">' +
      items.map(function (it) { return repeaterRow(fields, it); }).join('') +
      '</div><button type="button" class="btn btn-outline btn-sm repeater-add" data-rep-add="' + id + '">' + U.icon('plus', 14) + ' افزودن ردیف</button>';
  }

  function readRepeater(id, fields) {
    var host = document.getElementById(id);
    if (!host) return [];
    var rows = [];
    U.$$('.repeater-row', host).forEach(function (row) {
      var obj = {};
      var hasValue = false;
      fields.forEach(function (f) {
        var input = row.querySelector('[data-field="' + f.key + '"]');
        var v = input ? input.value.trim() : '';
        if (f.type === 'number') v = Number(U.normalizeDigits(v).replace(/[^\d.-]/g, '')) || 0;
        if (v) hasValue = true;
        obj[f.key] = v;
      });
      if (hasValue) rows.push(obj);
    });
    return rows;
  }

  function linesToArray(text) {
    return String(text || '').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function arrayToLines(arr) {
    return (Array.isArray(arr) ? arr : []).join('\n');
  }

  /* ---------- پیش‌نمایش Markdown سمت کاربر (فقط برای ویرایشگر) ---------- */
  function mdPreview(src) {
    var safe = esc(src || '');
    var lines = safe.replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    var listType = null;
    var para = [];
    function inline(t) {
      return t
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    }
    function flush() {
      if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; }
      if (listType) { out.push('</' + listType + '>'); listType = null; }
    }
    lines.forEach(function (line) {
      var h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) { flush(); out.push('<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'); return; }
      if (!line.trim()) { flush(); return; }
      var ul = line.match(/^\s*[-*]\s+(.*)$/);
      if (ul) {
        if (para.length) flush();
        if (listType !== 'ul') { if (listType) flush(); out.push('<ul>'); listType = 'ul'; }
        out.push('<li>' + inline(ul[1]) + '</li>');
        return;
      }
      var ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ol) {
        if (para.length) flush();
        if (listType !== 'ol') { if (listType) flush(); out.push('<ol>'); listType = 'ol'; }
        out.push('<li>' + inline(ol[1]) + '</li>');
        return;
      }
      if (listType) { flush(); }
      para.push(line.trim());
    });
    flush();
    return out.join('');
  }

  /* ======================================================================
     بارگذاری و رندر
     ====================================================================== */
  function loadAll(silent) {
    return Promise.all([
      AJ.api.get('/api/cms/overview'),
      AJ.api.get('/api/cms/projects'),
      AJ.api.get('/api/cms/articles'),
      AJ.api.get('/api/cms/services'),
      AJ.api.get('/api/cms/settings')
    ]).then(function (res) {
      state.overview = res[0].data;
      state.projects = res[1].data || [];
      state.articles = res[2].data || [];
      state.services = res[3].data || [];
      state.settings = res[4].data || {};
      render();
      if (silent) U.toast('داده‌ها به‌روزرسانی شد', 'success');
    }).catch(handleError);
  }

  var VIEW_META = {
    overview: { title: 'نمای کلی محتوا', sub: 'خلاصه وضعیت نمونه‌کارها، مقالات و خدمات' },
    projects: { title: 'نمونه‌کارها', sub: 'افزودن، ویرایش و حذف پروژه‌های سایت' },
    articles: { title: 'مقالات', sub: 'نوشتن، ویرایش و انتشار مطالب وبلاگ' },
    services: { title: 'خدمات', sub: 'مدیریت صفحات خدمات و شرح آن‌ها' },
    settings: { title: 'تنظیمات سایت', sub: 'اطلاعات تماس، هیرو، درباره من، فرم‌ها و سئو' }
  };

  function updateCounts() {
    var map = {
      projects: state.projects.length,
      articles: state.articles.length,
      services: state.services.length
    };
    Object.keys(map).forEach(function (k) {
      var el = document.querySelector('[data-count="' + k + '"]');
      if (el) el.textContent = U.toFa(map[k]);
    });
  }

  function render() {
    var meta = VIEW_META[state.view] || VIEW_META.overview;
    document.getElementById('viewTitle').textContent = meta.title;
    document.getElementById('viewSubtitle').textContent = meta.sub;
    U.$$('.p-nav-btn[data-view]').forEach(function (btn) {
      if (btn.getAttribute('data-view') === state.view) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    updateCounts();

    var renderers = { overview: renderOverview, projects: renderProjects, articles: renderArticles, services: renderServices, settings: renderSettings };
    contentEl.innerHTML = (renderers[state.view] || renderOverview)();
  }

  /* ---------- نمای کلی ---------- */
  function renderOverview() {
    var o = state.overview || { counts: {}, recentArticles: [], recentProjects: [] };
    var c = o.counts || {};
    var html = '<div class="mini-stats">' +
      '<div class="mini-stat"><span>نمونه‌کارها</span><strong>' + U.toFa(c.projects || 0) + '</strong></div>' +
      '<div class="mini-stat"><span>مقالات منتشرشده</span><strong>' + U.toFa(c.articlesPublished || 0) + '</strong></div>' +
      '<div class="mini-stat"><span>پیش‌نویس‌ها</span><strong>' + U.toFa(c.articlesDraft || 0) + '</strong></div>' +
      '<div class="mini-stat"><span>بازدید مقالات</span><strong>' + U.formatNumber(c.articleViews || 0) + '</strong></div>' +
    '</div>';

    html += '<div class="cms-card"><h2>دسترسی سریع</h2><p class="hint">کارهای رایج را از اینجا شروع کنید.</p>' +
      '<div class="cms-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="project-add">' + U.icon('plus', 15) + ' نمونه‌کار جدید</button>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="article-add">' + U.icon('plus', 15) + ' مقاله جدید</button>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="service-add">' + U.icon('plus', 15) + ' خدمت جدید</button>' +
        '<a class="btn btn-outline btn-sm" href="/crm">' + U.icon('target', 15) + ' سرنخ‌ها و فروش (' + U.toFa((c.ordersNew || 0) + (c.messagesNew || 0)) + ' مورد جدید)</a>' +
      '</div></div>';

    html += '<div class="chart-grid">' +
      '<section class="cms-card"><h2>آخرین مقالات</h2><p class="hint">بر اساس آخرین ویرایش</p>' +
        ((o.recentArticles || []).length ? '<div class="table-wrap"><table class="data-table" style="min-width:0"><thead><tr><th>عنوان</th><th>وضعیت</th><th>بازدید</th><th></th></tr></thead><tbody>' +
          o.recentArticles.map(function (a) {
            return '<tr><td><span class="cell-main">' + esc(a.title) + '</span><span class="cell-sub">' + esc(U.formatDate(a.updatedAt || a.createdAt)) + '</span></td>' +
              '<td>' + (a.status === 'published' ? '<span class="badge badge-accent">منتشرشده</span>' : '<span class="badge">پیش‌نویس</span>') + '</td>' +
              '<td>' + U.toFa(a.views || 0) + '</td>' +
              '<td><button type="button" class="btn btn-outline btn-sm" data-action="article-edit" data-id="' + esc(a.id) + '">ویرایش</button></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty"><strong>هنوز مقاله‌ای ندارید</strong><span>اولین مقاله را بنویسید.</span></div>') +
      '</section>' +
      '<section class="cms-card"><h2>آخرین نمونه‌کارها</h2><p class="hint">بر اساس آخرین ویرایش</p>' +
        ((o.recentProjects || []).length ? '<div class="table-wrap"><table class="data-table" style="min-width:0"><thead><tr><th>عنوان</th><th>وضعیت</th><th></th></tr></thead><tbody>' +
          o.recentProjects.map(function (p) {
            return '<tr><td><span class="cell-main">' + esc(p.title) + '</span><span class="cell-sub">' + esc(U.formatDate(p.updatedAt || p.createdAt)) + '</span></td>' +
              '<td>' + (p.published ? '<span class="badge badge-accent">منتشرشده</span>' : '<span class="badge">پیش‌نویس</span>') + '</td>' +
              '<td><button type="button" class="btn btn-outline btn-sm" data-action="project-edit" data-id="' + esc(p.id) + '">ویرایش</button></td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty"><strong>هنوز نمونه‌کاری ندارید</strong><span>اولین پروژه را اضافه کنید.</span></div>') +
      '</section>' +
    '</div>';
    return html;
  }

  /* ---------- فهرست نمونه‌کارها ---------- */
  function renderProjects() {
    var q = state.search.trim().toLowerCase();
    var cats = state.settings.categories || [];
    var rows = state.projects.filter(function (p) {
      if (!q) return true;
      return [p.title, p.slug, p.summary, p.category].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var html = '<div class="view-toolbar"><div class="group">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="project-add">' + U.icon('plus', 15) + ' افزودن نمونه‌کار</button>' +
      '</div><span class="result-count">' + U.toFa(rows.length) + ' نمونه‌کار · ' + U.toFa(state.projects.filter(function (p) { return p.published; }).length) + ' منتشرشده</span></div>';

    html += '<div class="table-card"><div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th scope="col">پروژه</th><th scope="col">دسته</th><th scope="col">سال</th><th scope="col">وضعیت</th><th scope="col">ترتیب</th><th scope="col">عملیات</th>' +
      '</tr></thead><tbody>';
    if (!rows.length) {
      html += '<tr><td colspan="6"><div class="empty"><strong>نمونه‌کاری یافت نشد</strong><span>با دکمه «افزودن نمونه‌کار» شروع کنید.</span></div></td></tr>';
    } else {
      rows.forEach(function (p) {
        var cat = cats.filter(function (c) { return c.id === p.category; })[0];
        html += '<tr>' +
          '<td><div class="cell-flex"><span class="thumb-sm" style="background:' + esc(p.accent || 'var(--surface-3)') + '">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" />' : U.icon(p.icon || 'layout', 16)) + '</span>' +
            '<div><span class="cell-main">' + esc(p.title) + '</span><span class="cell-sub" dir="ltr">/portfolio/' + esc(p.slug) + '</span></div></div></td>' +
          '<td><span class="badge">' + esc(cat ? cat.label : p.category) + '</span></td>' +
          '<td>' + esc(p.year || '—') + '</td>' +
          '<td>' + (p.published ? '<span class="badge badge-accent">منتشرشده</span>' : '<span class="badge">پیش‌نویس</span>') + (p.featured ? ' <span class="badge badge-gold">شاخص</span>' : '') + '</td>' +
          '<td>' + U.toFa(p.sort || 0) + '</td>' +
          '<td><div class="row-actions">' +
            (p.published ? '<a class="icon-btn" href="/portfolio/' + encodeURIComponent(p.slug) + '" target="_blank" rel="noopener" aria-label="مشاهده صفحه" title="مشاهده صفحه">' + U.icon('eye', 15) + '</a>' : '') +
            '<button type="button" class="icon-btn" data-action="project-edit" data-id="' + esc(p.id) + '" aria-label="ویرایش ' + esc(p.title) + '" title="ویرایش">' + U.icon('edit', 15) + '</button>' +
            '<button type="button" class="icon-btn is-danger" data-action="project-delete" data-id="' + esc(p.id) + '" aria-label="حذف ' + esc(p.title) + '" title="حذف">' + U.icon('trash', 15) + '</button>' +
          '</div></td></tr>';
      });
    }
    html += '</tbody></table></div></div>';
    return html;
  }

  /* ---------- فهرست مقالات ---------- */
  function renderArticles() {
    var q = state.search.trim().toLowerCase();
    var cats = state.settings.articleCategories || [];
    var rows = state.articles.filter(function (a) {
      if (!q) return true;
      return [a.title, a.slug, a.excerpt, a.category].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var html = '<div class="view-toolbar"><div class="group">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="article-add">' + U.icon('plus', 15) + ' مقاله جدید</button>' +
      '</div><span class="result-count">' + U.toFa(rows.length) + ' مقاله · ' + U.toFa(state.articles.filter(function (a) { return a.status === 'published'; }).length) + ' منتشرشده</span></div>';

    html += '<div class="table-card"><div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th scope="col">مقاله</th><th scope="col">دسته</th><th scope="col">وضعیت</th><th scope="col">بازدید</th><th scope="col">تاریخ انتشار</th><th scope="col">عملیات</th>' +
      '</tr></thead><tbody>';
    if (!rows.length) {
      html += '<tr><td colspan="6"><div class="empty"><strong>مقاله‌ای یافت نشد</strong><span>اولین مطلب را بنویسید.</span></div></td></tr>';
    } else {
      rows.forEach(function (a) {
        var cat = cats.filter(function (c) { return c.id === a.category; })[0];
        html += '<tr>' +
          '<td><span class="cell-main">' + esc(a.title) + '</span><span class="cell-sub" dir="ltr">/articles/' + esc(a.slug) + '</span></td>' +
          '<td><span class="badge">' + esc(cat ? cat.label : a.category) + '</span></td>' +
          '<td>' + (a.status === 'published' ? '<span class="badge badge-accent">منتشرشده</span>' : '<span class="badge badge-warning">پیش‌نویس</span>') + (a.featured ? ' <span class="badge badge-gold">ویژه</span>' : '') + '</td>' +
          '<td>' + U.toFa(a.views || 0) + '</td>' +
          '<td>' + esc(a.publishedAt ? U.formatDate(a.publishedAt) : '—') + '</td>' +
          '<td><div class="row-actions">' +
            (a.status === 'published' ? '<a class="icon-btn" href="/articles/' + encodeURIComponent(a.slug) + '" target="_blank" rel="noopener" aria-label="مشاهده مقاله" title="مشاهده">' + U.icon('eye', 15) + '</a>' : '') +
            '<button type="button" class="icon-btn" data-action="article-edit" data-id="' + esc(a.id) + '" aria-label="ویرایش ' + esc(a.title) + '" title="ویرایش">' + U.icon('edit', 15) + '</button>' +
            '<button type="button" class="icon-btn is-danger" data-action="article-delete" data-id="' + esc(a.id) + '" aria-label="حذف ' + esc(a.title) + '" title="حذف">' + U.icon('trash', 15) + '</button>' +
          '</div></td></tr>';
      });
    }
    html += '</tbody></table></div></div>';
    return html;
  }

  /* ---------- فهرست خدمات ---------- */
  function renderServices() {
    var q = state.search.trim().toLowerCase();
    var rows = state.services.filter(function (s) {
      if (!q) return true;
      return [s.title, s.slug, s.summary].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var html = '<div class="view-toolbar"><div class="group">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="service-add">' + U.icon('plus', 15) + ' افزودن خدمت</button>' +
      '</div><span class="result-count">' + U.toFa(rows.length) + ' خدمت</span></div>';

    html += '<div class="table-card"><div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th scope="col">خدمت</th><th scope="col">قیمت پایه</th><th scope="col">مدت</th><th scope="col">وضعیت</th><th scope="col">ترتیب</th><th scope="col">عملیات</th>' +
      '</tr></thead><tbody>';
    if (!rows.length) {
      html += '<tr><td colspan="6"><div class="empty"><strong>خدمتی یافت نشد</strong><span>اولین خدمت را اضافه کنید.</span></div></td></tr>';
    } else {
      rows.forEach(function (s) {
        html += '<tr>' +
          '<td><div class="cell-flex"><span class="thumb-sm">' + U.icon(s.icon || 'layout', 16) + '</span><div><span class="cell-main">' + esc(s.title) + '</span><span class="cell-sub" dir="ltr">/services/' + esc(s.slug) + '</span></div></div></td>' +
          '<td>' + (s.priceFrom ? esc(U.formatToman(s.priceFrom)) : 'استعلامی') + '</td>' +
          '<td>' + esc(s.duration || '—') + '</td>' +
          '<td>' + (s.published ? '<span class="badge badge-accent">منتشرشده</span>' : '<span class="badge">پیش‌نویس</span>') + '</td>' +
          '<td>' + U.toFa(s.sort || 0) + '</td>' +
          '<td><div class="row-actions">' +
            (s.published ? '<a class="icon-btn" href="/services/' + encodeURIComponent(s.slug) + '" target="_blank" rel="noopener" aria-label="مشاهده صفحه" title="مشاهده">' + U.icon('eye', 15) + '</a>' : '') +
            '<button type="button" class="icon-btn" data-action="service-edit" data-id="' + esc(s.id) + '" aria-label="ویرایش ' + esc(s.title) + '" title="ویرایش">' + U.icon('edit', 15) + '</button>' +
            '<button type="button" class="icon-btn is-danger" data-action="service-delete" data-id="' + esc(s.id) + '" aria-label="حذف ' + esc(s.title) + '" title="حذف">' + U.icon('trash', 15) + '</button>' +
          '</div></td></tr>';
      });
    }
    html += '</tbody></table></div></div>';
    return html;
  }

  /* ======================================================================
     فرم‌های نمونه‌کار، خدمت و مقاله
     ====================================================================== */
  function openProjectForm(item) {
    var editing = !!item;
    var cats = (state.settings.categories || []).map(function (c) { return { id: c.id, label: c.label }; });
    var p = item || { title: '', slug: '', category: cats[0] ? cats[0].id : 'web', summary: '', challenge: '', solution: '', tools: [], year: '', role: '', image: '', link: '', accent: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)', icon: 'layout', featured: false, published: true, sort: 0 };
    var fields = [
      { name: 'title', label: 'عنوان پروژه', full: true, placeholder: 'مثلاً: طراحی رابط کاربری اپلیکیشن…' },
      { name: 'slug', label: 'نامک (slug)', ltr: true, hint: 'خالی بگذارید تا از عنوان ساخته شود', placeholder: 'project-slug' },
      { name: 'category', label: 'دسته‌بندی', type: 'select', options: cats },
      { name: 'year', label: 'سال اجرا', placeholder: '۱۴۰۵' },
      { name: 'role', label: 'نقش شما در پروژه', placeholder: 'طراح رابط کاربری و توسعه' },
      { name: 'summary', label: 'توضیح کوتاه (کارت و متا)', type: 'textarea', rows: 2, full: true },
      { name: 'challenge', label: 'چالش پروژه', type: 'textarea', rows: 3, full: true },
      { name: 'solution', label: 'راه‌حل و اجرا', type: 'textarea', rows: 3, full: true },
      { name: 'tools', label: 'ابزارها (با کاما جدا کنید)', full: true, placeholder: 'Figma, Illustrator, JavaScript' },
      { name: 'image', label: 'آدرس تصویر شاخص', ltr: true, placeholder: 'https://… یا /assets/img/…' },
      { name: 'link', label: 'لینک نمونه زنده', ltr: true, placeholder: 'https://…' },
      { name: 'icon', label: 'آیکون', type: 'select', options: ICON_OPTIONS },
      { name: 'accent', label: 'گرادیان پس‌زمینه', ltr: true, hint: 'مثال: linear-gradient(135deg, #064e3b 0%, #0f172a 100%)' },
      { name: 'sort', label: 'ترتیب نمایش', type: 'number' },
      { name: 'featured', label: 'پروژه شاخص', type: 'checkbox', hint: 'نمایش در بخش نمونه‌کارهای شاخص صفحه اصلی' },
      { name: 'published', label: 'منتشرشده', type: 'checkbox', hint: 'در سایت عمومی نمایش داده شود' }
    ];
    var values = {
      title: p.title, slug: p.slug, category: p.category, year: p.year, role: p.role, summary: p.summary,
      challenge: p.challenge, solution: p.solution, tools: (p.tools || []).join(', '), image: p.image, link: p.link,
      icon: p.icon, accent: p.accent, sort: p.sort, featured: p.featured ? '1' : '', published: p.published ? '1' : ''
    };
    var body = '<form id="cmsForm" class="modal-form" novalidate>' +
      '<div class="auth-alert" id="cmsFormAlert" role="alert"><span id="cmsFormAlertText"></span></div>' +
      '<div class="cms-grid-2">' + fields.map(function (f) { return fieldHtml(f, values[f.name]); }).join('') + '</div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-cancel>انصراف</button>' +
      '<button type="submit" class="btn btn-primary">' + (editing ? 'ذخیره تغییرات' : 'افزودن نمونه‌کار') + '</button></div></form>';

    var dialog = openModal(editing ? 'ویرایش نمونه‌کار' : 'افزودن نمونه‌کار جدید', body);
    var form = document.getElementById('cmsForm');
    form.querySelector('[data-cancel]').addEventListener('click', function () { dialog.close(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        title: readField(form, 'title'),
        slug: readField(form, 'slug'),
        category: readField(form, 'category'),
        year: readField(form, 'year'),
        role: readField(form, 'role'),
        summary: readField(form, 'summary'),
        challenge: readField(form, 'challenge'),
        solution: readField(form, 'solution'),
        tools: readField(form, 'tools').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        image: readField(form, 'image'),
        link: readField(form, 'link'),
        icon: readField(form, 'icon'),
        accent: readField(form, 'accent'),
        sort: readField(form, 'sort', 'number'),
        featured: readField(form, 'featured', 'checkbox'),
        published: readField(form, 'published', 'checkbox')
      };
      if (payload.title.length < 3) { showFormAlert('عنوان پروژه باید حداقل ۳ کاراکتر باشد.'); form.querySelector('[name="title"]').focus(); return; }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> در حال ذخیره…';
      var req = editing ? AJ.api.put('/api/cms/projects/' + encodeURIComponent(item.id), payload) : AJ.api.post('/api/cms/projects', payload);
      req.then(function () {
        dialog.close();
        U.toast(editing ? 'نمونه‌کار ویرایش شد' : 'نمونه‌کار جدید افزوده شد', 'success');
        loadAll(false);
      }).catch(function (err) {
        showFormAlert(err && err.message ? err.message : 'ذخیره ناموفق بود.');
        btn.disabled = false; btn.textContent = editing ? 'ذخیره تغییرات' : 'افزودن نمونه‌کار';
        if (err && err.status === 401) handleError(err);
      });
    });
  }

  function openServiceForm(item) {
    var editing = !!item;
    var s = item || { title: '', slug: '', icon: 'layout', summary: '', description: '', features: [], priceFrom: 0, duration: '', sort: 0, published: true };
    var fields = [
      { name: 'title', label: 'عنوان خدمت', full: true },
      { name: 'slug', label: 'نامک (slug)', ltr: true, hint: 'خالی بگذارید تا از عنوان ساخته شود' },
      { name: 'icon', label: 'آیکون', type: 'select', options: ICON_OPTIONS },
      { name: 'summary', label: 'توضیح کوتاه (کارت و متا)', type: 'textarea', rows: 2, full: true },
      { name: 'description', label: 'شرح کامل (Markdown)', type: 'textarea', rows: 6, full: true, hint: 'می‌توانید از ## عنوان، **بولد** و لیست استفاده کنید.' },
      { name: 'features', label: 'ویژگی‌ها (هر خط یک مورد)', type: 'textarea', rows: 4, full: true },
      { name: 'priceFrom', label: 'شروع قیمت (تومان)', type: 'number', step: 100000 },
      { name: 'duration', label: 'مدت تقریبی اجرا', placeholder: '۲ تا ۶ هفته' },
      { name: 'sort', label: 'ترتیب نمایش', type: 'number' },
      { name: 'published', label: 'منتشرشده', type: 'checkbox', hint: 'در سایت عمومی نمایش داده شود' }
    ];
    var values = {
      title: s.title, slug: s.slug, icon: s.icon, summary: s.summary, description: s.description || '',
      features: arrayToLines(s.features), priceFrom: s.priceFrom, duration: s.duration, sort: s.sort, published: s.published ? '1' : ''
    };
    var body = '<form id="cmsForm" class="modal-form" novalidate>' +
      '<div class="auth-alert" id="cmsFormAlert" role="alert"><span id="cmsFormAlertText"></span></div>' +
      '<div class="cms-grid-2">' + fields.map(function (f) { return fieldHtml(f, values[f.name]); }).join('') + '</div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-cancel>انصراف</button>' +
      '<button type="submit" class="btn btn-primary">' + (editing ? 'ذخیره تغییرات' : 'افزودن خدمت') + '</button></div></form>';

    var dialog = openModal(editing ? 'ویرایش خدمت' : 'افزودن خدمت جدید', body);
    var form = document.getElementById('cmsForm');
    form.querySelector('[data-cancel]').addEventListener('click', function () { dialog.close(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        title: readField(form, 'title'), slug: readField(form, 'slug'), icon: readField(form, 'icon'),
        summary: readField(form, 'summary'), description: readField(form, 'description'),
        features: linesToArray(readField(form, 'features')), priceFrom: readField(form, 'priceFrom', 'number'),
        duration: readField(form, 'duration'), sort: readField(form, 'sort', 'number'), published: readField(form, 'published', 'checkbox')
      };
      if (payload.title.length < 3) { showFormAlert('عنوان خدمت باید حداقل ۳ کاراکتر باشد.'); form.querySelector('[name="title"]').focus(); return; }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> در حال ذخیره…';
      var req = editing ? AJ.api.put('/api/cms/services/' + encodeURIComponent(item.id), payload) : AJ.api.post('/api/cms/services', payload);
      req.then(function () {
        dialog.close();
        U.toast(editing ? 'خدمت ویرایش شد' : 'خدمت جدید افزوده شد', 'success');
        loadAll(false);
      }).catch(function (err) {
        showFormAlert(err && err.message ? err.message : 'ذخیره ناموفق بود.');
        btn.disabled = false; btn.textContent = editing ? 'ذخیره تغییرات' : 'افزودن خدمت';
        if (err && err.status === 401) handleError(err);
      });
    });
  }

  function openArticleEditor(item) {
    var editing = !!item;
    var cats = (state.settings.articleCategories || []).map(function (c) { return { id: c.id, label: c.label }; });
    var a = item || { title: '', slug: '', excerpt: '', content: '', cover: '', category: cats[0] ? cats[0].id : 'design', tags: [], status: 'draft', featured: false };
    var fields = [
      { name: 'title', label: 'عنوان مقاله', full: true },
      { name: 'slug', label: 'نامک (slug)', ltr: true, hint: 'خالی بگذارید تا از عنوان ساخته شود' },
      { name: 'category', label: 'دسته‌بندی', type: 'select', options: cats },
      { name: 'status', label: 'وضعیت انتشار', type: 'select', options: [{ id: 'draft', label: 'پیش‌نویس' }, { id: 'published', label: 'منتشرشده' }] },
      { name: 'tags', label: 'برچسب‌ها (با کاما)', placeholder: 'تایپوگرافی, رابط کاربری' },
      { name: 'cover', label: 'آدرس تصویر کاور', ltr: true, placeholder: 'https://… یا /assets/img/…' },
      { name: 'excerpt', label: 'خلاصه مقاله (برای فهرست و سئو)', type: 'textarea', rows: 2, full: true },
      { name: 'featured', label: 'مقاله ویژه', type: 'checkbox', hint: 'نمایش در بالای فهرست مقالات' }
    ];
    var values = {
      title: a.title, slug: a.slug, category: a.category, status: a.status, tags: (a.tags || []).join(', '),
      cover: a.cover, excerpt: a.excerpt, featured: a.featured ? '1' : ''
    };

    var body = '<form id="cmsForm" class="modal-form" novalidate>' +
      '<div class="auth-alert" id="cmsFormAlert" role="alert"><span id="cmsFormAlertText"></span></div>' +
      '<div class="cms-grid-2">' + fields.map(function (f) { return fieldHtml(f, values[f.name]); }).join('') + '</div>' +
      '<div class="field full"><label for="f_content">متن مقاله (Markdown) <span aria-hidden="true">*</span></label>' +
        '<div class="editor-toolbar" role="group" aria-label="ابزار ویرایش">' +
          '<button type="button" class="btn btn-outline" data-md="## عنوان">عنوان</button>' +
          '<button type="button" class="btn btn-outline" data-md="**متن مهم**">بولد</button>' +
          '<button type="button" class="btn btn-outline" data-md="- مورد اول\n- مورد دوم">لیست</button>' +
          '<button type="button" class="btn btn-outline" data-md="[متن لینک](https://example.com)">لینک</button>' +
          '<button type="button" class="btn btn-outline" data-md="> نقل‌قول">نقل‌قول</button>' +
          '<button type="button" class="btn btn-outline" data-md-preview>' + U.icon('eye', 14) + ' به‌روزرسانی پیش‌نمایش</button>' +
        '</div>' +
        '<div class="editor-split">' +
          '<div class="editor-pane"><span class="editor-pane-label">متن</span><textarea class="textarea" id="f_content" name="content" rows="16" placeholder="متن مقاله را اینجا بنویسید…">' + esc(a.content || '') + '</textarea></div>' +
          '<div class="editor-pane"><span class="editor-pane-label">پیش‌نمایش</span><div class="preview-pane" id="articlePreview"><div class="prose">' + mdPreview(a.content || '') + '</div></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="modal-foot"><button type="button" class="btn btn-ghost" data-cancel>انصراف</button>' +
      '<button type="submit" class="btn btn-primary">' + (editing ? 'ذخیره مقاله' : 'ایجاد مقاله') + '</button></div></form>';

    var dialog = openModal(editing ? 'ویرایش مقاله' : 'نوشتن مقاله جدید', body, { initialFocus: document.getElementById('f_title') });
    var form = document.getElementById('cmsForm');
    var contentElArea = document.getElementById('f_content');
    var preview = document.getElementById('articlePreview');

    function updatePreview() { preview.innerHTML = '<div class="prose">' + mdPreview(contentElArea.value) + '</div>'; }
    contentElArea.addEventListener('input', U.debounce(updatePreview, 250));
    form.querySelector('[data-md-preview]').addEventListener('click', updatePreview);
    U.$$('[data-md]', form).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var snippet = btn.getAttribute('data-md');
        var start = contentElArea.selectionStart || contentElArea.value.length;
        var before = contentElArea.value.slice(0, start);
        var after = contentElArea.value.slice(start);
        var prefix = before && !before.endsWith('\n') ? '\n' : '';
        contentElArea.value = before + prefix + snippet + '\n' + after;
        contentElArea.focus();
        contentElArea.selectionStart = contentElArea.selectionEnd = (before + prefix + snippet).length;
        updatePreview();
      });
    });
    form.querySelector('[data-cancel]').addEventListener('click', function () { dialog.close(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        title: readField(form, 'title'), slug: readField(form, 'slug'), category: readField(form, 'category'),
        status: readField(form, 'status'), tags: readField(form, 'tags').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        cover: readField(form, 'cover'), excerpt: readField(form, 'excerpt'), featured: readField(form, 'featured', 'checkbox'),
        content: contentElArea.value.trim()
      };
      if (payload.title.length < 3) { showFormAlert('عنوان مقاله باید حداقل ۳ کاراکتر باشد.'); form.querySelector('[name="title"]').focus(); return; }
      if (payload.content.length < 20) { showFormAlert('متن مقاله باید حداقل ۲۰ کاراکتر باشد.'); contentElArea.focus(); return; }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> در حال ذخیره…';
      var req = editing ? AJ.api.put('/api/cms/articles/' + encodeURIComponent(item.id), payload) : AJ.api.post('/api/cms/articles', payload);
      req.then(function () {
        dialog.close();
        U.toast(editing ? 'مقاله ذخیره شد' : (payload.status === 'published' ? 'مقاله منتشر شد' : 'پیش‌نویس ذخیره شد'), 'success');
        loadAll(false);
      }).catch(function (err) {
        showFormAlert(err && err.message ? err.message : 'ذخیره ناموفق بود.');
        btn.disabled = false; btn.textContent = editing ? 'ذخیره مقاله' : 'ایجاد مقاله';
        if (err && err.status === 401) handleError(err);
      });
    });
  }

  function showFormAlert(message) {
    var box = document.getElementById('cmsFormAlert');
    var txt = document.getElementById('cmsFormAlertText');
    if (!box || !txt) return;
    txt.textContent = message || '';
    box.classList.toggle('is-show', !!message);
  }

  /* ======================================================================
     تنظیمات سایت
     ====================================================================== */
  var SETTINGS_TABS = [
    { key: 'site', label: 'اطلاعات سایت و تماس' },
    { key: 'hero', label: 'بخش هیرو' },
    { key: 'about', label: 'درباره من' },
    { key: 'skills', label: 'مهارت‌ها و روند کار' },
    { key: 'form', label: 'فرم‌ها و دسته‌ها' },
    { key: 'seo', label: 'سئو' }
  ];

  function renderSettings() {
    var tabs = '<div class="cms-tabs" role="tablist" aria-label="بخش‌های تنظیمات">' + SETTINGS_TABS.map(function (t) {
      return '<button type="button" class="cms-tab" role="tab" id="stab_' + t.key + '" aria-selected="' + (state.settingsTab === t.key) + '" aria-controls="settingsPanel" data-settings-tab="' + t.key + '">' + esc(t.label) + '</button>';
    }).join('') + '</div>';

    return tabs + '<div id="settingsPanel" role="tabpanel" aria-labelledby="stab_' + state.settingsTab + '" class="cms-section">' + renderSettingsForm(state.settingsTab) + '</div>';
  }

  function sf(key, label, value, type, opts) {
    opts = opts || {};
    var id = 'set_' + key + '_' + opts.name;
    var val = value == null ? '' : String(value);
    var control;
    if (type === 'textarea') control = '<textarea class="textarea" id="' + id + '" data-set="' + opts.name + '" rows="' + (opts.rows || 3) + '">' + esc(val) + '</textarea>';
    else if (type === 'select') control = '<select class="select" id="' + id + '" data-set="' + opts.name + '">' + (opts.options || []).map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === val ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('') + '</select>';
    else control = '<input class="input" type="' + (type || 'text') + '" id="' + id + '" data-set="' + opts.name + '" value="' + esc(val) + '"' + (opts.ltr ? ' dir="ltr"' : '') + ' placeholder="' + esc(opts.placeholder || '') + '" />';
    return '<div class="field' + (opts.full ? ' full' : '') + '"><label for="' + id + '">' + esc(label) + '</label>' + control + (opts.hint ? '<span class="hint">' + esc(opts.hint) + '</span>' : '') + '</div>';
  }

  function settingsCard(inner) {
    return '<div class="cms-card">' + inner + '</div>';
  }

  function renderSettingsForm(tab) {
    var s = state.settings;
    var site = s.site || {};
    var hero = s.hero || {};
    var about = s.about || {};
    var form = s.form || {};
    var seo = s.seo || {};
    var saveBtn = '<div class="cms-actions"><button type="button" class="btn btn-primary" data-action="settings-save">' + U.icon('check', 16) + ' ذخیره تغییرات</button><span class="result-count" id="settingsStatus" role="status" aria-live="polite"></span></div>';

    if (tab === 'site') {
      var contactFields = [
        { key: 'label', label: 'عنوان' }, { key: 'value', label: 'مقدار' }, { key: 'href', label: 'لینک' },
        { key: 'icon', label: 'آیکون', type: 'select', options: CONTACT_ICONS.map(function (i) { return { id: i, label: i }; }) },
        { key: 'copy', label: 'متن کپی' }, { key: 'id', label: 'شناسه' }
      ];
      return settingsCard(
        '<h2>اطلاعات سایت</h2><p class="hint">نام، شعار و اطلاعات نمایش‌داده‌شده در هدر، فوتر و صفحه اصلی.</p>' +
        '<div class="cms-grid-2">' +
          sf('site', 'نام و نام خانوادگی', site.name, 'text', { name: 'name' }) +
          sf('site', 'نام لاتین', site.nameEn, 'text', { name: 'nameEn', ltr: true }) +
          sf('site', 'حروف نشان (Initials)', site.initials, 'text', { name: 'initials', ltr: true }) +
          sf('site', 'نقش / تخصص', site.role, 'text', { name: 'role' }) +
          sf('site', 'شعار (Tagline)', site.tagline, 'text', { name: 'tagline', full: true }) +
          sf('site', 'وضعیت پذیرش پروژه', site.availability, 'text', { name: 'availability' }) +
          sf('site', 'موقعیت مکانی', site.location, 'text', { name: 'location' }) +
          sf('site', 'آدرس وب‌سایت', site.website, 'text', { name: 'website', ltr: true }) +
          sf('site', 'ایمیل رسمی (اختیاری)', site.email, 'text', { name: 'email', ltr: true }) +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label>راه‌های ارتباطی</label>' +
          repeaterHtml('rep_contacts', contactFields, site.contacts || []) +
          '<span class="hint">این موارد در صفحه تماس، فوتر و کارت معرفی صفحه اصلی نمایش داده می‌شوند.</span></div>' +
        saveBtn
      );
    }

    if (tab === 'hero') {
      return settingsCard(
        '<h2>بخش هیرو (صفحه اصلی)</h2><p class="hint">عنوان بزرگ، توضیح، دکمه‌ها و آمار پایین هیرو.</p>' +
        '<div class="cms-grid-3">' +
          sf('hero', 'عنوان — بخش اول', hero.titleBefore, 'text', { name: 'titleBefore' }) +
          sf('hero', 'عنوان — بخش رنگی', hero.highlight, 'text', { name: 'highlight' }) +
          sf('hero', 'عنوان — بخش پایانی', hero.titleAfter, 'text', { name: 'titleAfter' }) +
          sf('hero', 'توضیح معرفی', hero.description, 'textarea', { name: 'description', rows: 3, full: true }) +
          sf('hero', 'دکمه اصلی — متن', hero.primaryCta && hero.primaryCta.label, 'text', { name: 'primaryLabel' }) +
          sf('hero', 'دکمه اصلی — لینک', hero.primaryCta && hero.primaryCta.href, 'text', { name: 'primaryHref', ltr: true }) +
          sf('hero', 'دکمه دوم — متن', hero.secondaryCta && hero.secondaryCta.label, 'text', { name: 'secondaryLabel' }) +
          sf('hero', 'دکمه دوم — لینک', hero.secondaryCta && hero.secondaryCta.href, 'text', { name: 'secondaryHref', ltr: true }) +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label>آمار هیرو</label>' +
          repeaterHtml('rep_hero_stats', [{ key: 'value', label: 'مقدار' }, { key: 'label', label: 'توضیح' }], hero.stats || []) +
        '</div>' + saveBtn
      );
    }

    if (tab === 'about') {
      return settingsCard(
        '<h2>بخش درباره من</h2><p class="hint">متن معرفی، پاراگراف‌ها، ارزش‌ها و آمار صفحه درباره من.</p>' +
        '<div class="cms-grid-2">' +
          sf('about', 'عنوان', about.title, 'text', { name: 'title', full: true }) +
          sf('about', 'متن معرفی کوتاه', about.lead, 'textarea', { name: 'lead', rows: 2, full: true }) +
          sf('about', 'پاراگراف‌ها (هر خط یک پاراگراف)', (about.paragraphs || []).join('\n'), 'textarea', { name: 'paragraphs', rows: 6, full: true }) +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label>ارزش‌های کاری</label>' +
          repeaterHtml('rep_values', [{ key: 'title', label: 'عنوان' }, { key: 'desc', label: 'توضیح' }], about.values || []) +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label>آمار درباره من</label>' +
          repeaterHtml('rep_about_stats', [{ key: 'value', label: 'مقدار' }, { key: 'label', label: 'توضیح' }], about.stats || []) +
        '</div>' + saveBtn
      );
    }

    if (tab === 'skills') {
      return settingsCard(
        '<h2>مهارت‌ها، نرم‌افزارها و روند کار</h2><p class="hint">این بخش در صفحه درباره من و خدمات نمایش داده می‌شود.</p>' +
        '<div class="field full"><label>مهارت‌ها (سطح ۰ تا ۱۰۰)</label>' +
          repeaterHtml('rep_skills', [{ key: 'name', label: 'نام مهارت' }, { key: 'level', label: 'سطح', type: 'number' }], s.skills || []) +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label for="set_software">نرم‌افزارها و تکنولوژی‌ها (هر خط یک مورد)</label>' +
          '<textarea class="textarea" id="set_software" data-set="software" rows="4">' + esc(arrayToLines(s.software)) + '</textarea></div>' +
        '<div class="field full" style="margin-top:18px"><label>روند اجرای پروژه‌ها</label>' +
          repeaterHtml('rep_process', [{ key: 'step', label: 'شماره' }, { key: 'title', label: 'عنوان' }, { key: 'desc', label: 'توضیح' }], s.process || []) +
        '</div>' + saveBtn
      );
    }

    if (tab === 'form') {
      return settingsCard(
        '<h2>فرم‌ها، دسته‌ها و علاقه‌مندی‌ها</h2><p class="hint">گزینه‌های فرم ثبت سفارش، فیلتر نمونه‌کارها و خبرنامه.</p>' +
        '<div class="cms-grid-2">' +
          sf('form', 'انواع خدمت / پروژه (هر خط یک مورد)', (form.projectTypes || []).join('\n'), 'textarea', { name: 'projectTypes', rows: 5 }) +
          sf('form', 'گزینه‌های بودجه (هر خط یک مورد)', (form.budgets || []).join('\n'), 'textarea', { name: 'budgets', rows: 5 }) +
          sf('form', 'گزینه‌های زمان‌بندی (هر خط یک مورد)', (form.timelines || []).join('\n'), 'textarea', { name: 'timelines', rows: 3 }) +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label>علاقه‌مندی‌های خبرنامه</label>' +
          repeaterHtml('rep_interests', [{ key: 'id', label: 'شناسه (انگلیسی)' }, { key: 'label', label: 'عنوان' }], form.interests || []) +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label>دسته‌بندی نمونه‌کارها</label>' +
          repeaterHtml('rep_categories', [{ key: 'id', label: 'شناسه (انگلیسی)' }, { key: 'label', label: 'عنوان' }, { key: 'icon', label: 'آیکون', type: 'select', options: ICON_OPTIONS.map(function (i) { return { id: i, label: i }; }) }], s.categories || []) +
          '<span class="hint">توجه: شناسه دسته‌ها با دسته‌بندی پروژه‌های موجود هماهنگ باشد.</span>' +
        '</div>' +
        '<div class="field full" style="margin-top:18px"><label>دسته‌بندی مقالات</label>' +
          repeaterHtml('rep_article_cats', [{ key: 'id', label: 'شناسه (انگلیسی)' }, { key: 'label', label: 'عنوان' }], s.articleCategories || []) +
        '</div>' + saveBtn
      );
    }

    // seo
    return settingsCard(
      '<h2>تنظیمات سئو</h2><p class="hint">عنوان و توضیح پیش‌فرض صفحات و تصویر اشتراک‌گذاری.</p>' +
      '<div class="cms-grid-2">' +
        sf('seo', 'عنوان پیش‌فرض سایت', seo.title, 'text', { name: 'title', full: true }) +
        sf('seo', 'توضیح متا', seo.description, 'textarea', { name: 'description', rows: 3, full: true }) +
        sf('seo', 'کلمات کلیدی (با کاما)', seo.keywords, 'text', { name: 'keywords', full: true }) +
        sf('seo', 'آدرس تصویر OG', seo.ogImage, 'text', { name: 'ogImage', ltr: true, full: true, hint: 'مثلاً /assets/img/og-cover.jpg' }) +
      '</div>' + saveBtn
    );
  }

  function collectSettings(tab) {
    var panel = document.getElementById('settingsPanel');
    if (!panel) return {};
    function val(name) {
      var el = panel.querySelector('[data-set="' + name + '"]');
      return el ? el.value.trim() : '';
    }
    var s = state.settings;
    if (tab === 'site') {
      return {
        site: {
          name: val('name'), nameEn: val('nameEn'), initials: val('initials') || 'AJ', role: val('role'), tagline: val('tagline'),
          availability: val('availability'), location: val('location'), website: val('website'), email: val('email'),
          contacts: readRepeater('rep_contacts', [
            { key: 'label' }, { key: 'value' }, { key: 'href' }, { key: 'icon' }, { key: 'copy' }, { key: 'id' }
          ])
        }
      };
    }
    if (tab === 'hero') {
      return {
        hero: {
          titleBefore: val('titleBefore'), highlight: val('highlight'), titleAfter: val('titleAfter'), description: val('description'),
          primaryCta: { label: val('primaryLabel'), href: val('primaryHref') || '/portfolio' },
          secondaryCta: { label: val('secondaryLabel'), href: val('secondaryHref') || '/order' },
          stats: readRepeater('rep_hero_stats', [{ key: 'value' }, { key: 'label' }])
        }
      };
    }
    if (tab === 'about') {
      return {
        about: {
          title: val('title'), lead: val('lead'),
          paragraphs: linesToArray(val('paragraphs')),
          values: readRepeater('rep_values', [{ key: 'title' }, { key: 'desc' }]),
          stats: readRepeater('rep_about_stats', [{ key: 'value' }, { key: 'label' }])
        }
      };
    }
    if (tab === 'skills') {
      return {
        skills: readRepeater('rep_skills', [{ key: 'name' }, { key: 'level', type: 'number' }]),
        software: linesToArray(val('software')),
        process: readRepeater('rep_process', [{ key: 'step' }, { key: 'title' }, { key: 'desc' }])
      };
    }
    if (tab === 'form') {
      var currentForm = s.form || {};
      return {
        form: {
          projectTypes: linesToArray(val('projectTypes')),
          budgets: linesToArray(val('budgets')),
          timelines: linesToArray(val('timelines')),
          interests: readRepeater('rep_interests', [{ key: 'id' }, { key: 'label' }])
        },
        categories: readRepeater('rep_categories', [{ key: 'id' }, { key: 'label' }, { key: 'icon' }]),
        articleCategories: readRepeater('rep_article_cats', [{ key: 'id' }, { key: 'label' }])
      };
    }
    return {
      seo: { title: val('title'), description: val('description'), keywords: val('keywords'), ogImage: val('ogImage') }
    };
  }

  function saveSettings() {
    var tab = state.settingsTab;
    var data = collectSettings(tab);
    var keys = Object.keys(data);
    var statusEl = document.getElementById('settingsStatus');
    var btn = contentEl.querySelector('[data-action="settings-save"]');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> در حال ذخیره…'; }
    if (statusEl) statusEl.textContent = '';

    var chain = Promise.resolve();
    keys.forEach(function (key) {
      chain = chain.then(function () {
        return AJ.api.put('/api/cms/settings', { key: key, value: data[key] });
      });
    });
    chain.then(function () {
      keys.forEach(function (key) { state.settings[key] = data[key]; });
      U.toast('تنظیمات با موفقیت ذخیره شد', 'success');
      if (statusEl) statusEl.textContent = 'ذخیره شد ✓';
      render();
    }).catch(function (err) {
      U.toast(err && err.message ? err.message : 'ذخیره تنظیمات ناموفق بود', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = U.icon('check', 16) + ' ذخیره تغییرات'; }
      if (err && err.status === 401) handleError(err);
    });
  }

  /* ======================================================================
     رویدادها
     ====================================================================== */
  function bindEvents() {
    U.$$('.p-nav-btn[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.view = btn.getAttribute('data-view');
        state.search = '';
        var searchEl = document.getElementById('cmsSearch');
        if (searchEl) searchEl.value = '';
        render();
        window.scrollTo(0, 0);
        closeSidebar();
      });
    });

    var searchEl = document.getElementById('cmsSearch');
    if (searchEl) {
      searchEl.addEventListener('input', U.debounce(function () {
        state.search = searchEl.value;
        render();
      }, 200));
    }

    contentEl.addEventListener('click', function (e) {
      // تب‌های تنظیمات
      var tabBtn = e.target.closest('[data-settings-tab]');
      if (tabBtn) {
        state.settingsTab = tabBtn.getAttribute('data-settings-tab');
        render();
        return;
      }
      // افزودن ردیف تکرارشونده
      var addBtn = e.target.closest('[data-rep-add]');
      if (addBtn) {
        var host = document.getElementById(addBtn.getAttribute('data-rep-add'));
        if (!host) return;
        var fields = JSON.parse(host.getAttribute('data-rep-fields') || '[]');
        host.insertAdjacentHTML('beforeend', repeaterRow(fields, {}));
        var inputs = host.querySelectorAll('.repeater-row:last-child input, .repeater-row:last-child select');
        if (inputs.length) inputs[0].focus();
        return;
      }
      var rmBtn = e.target.closest('[data-rep-remove]');
      if (rmBtn) {
        var row = rmBtn.closest('.repeater-row');
        if (row) row.remove();
        return;
      }

      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      var id = btn.getAttribute('data-id');

      if (action === 'settings-save') { saveSettings(); return; }
      if (action === 'project-add') { openProjectForm(null); return; }
      if (action === 'project-edit') { openProjectForm(state.projects.filter(function (p) { return p.id === id; })[0]); return; }
      if (action === 'project-delete') {
        var p = state.projects.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف نمونه‌کار', 'آیا از حذف «' + (p ? p.title : '') + '» مطمئن هستید؟ این عملیات قابل بازگشت نیست.', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/cms/projects/' + encodeURIComponent(id)).then(function () {
            state.projects = state.projects.filter(function (x) { return x.id !== id; });
            U.toast('نمونه‌کار حذف شد', 'success');
            loadAll(false);
          }).catch(handleError);
        });
        return;
      }
      if (action === 'article-add') { openArticleEditor(null); return; }
      if (action === 'article-edit') { openArticleEditor(state.articles.filter(function (a) { return a.id === id; })[0]); return; }
      if (action === 'article-delete') {
        var a = state.articles.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف مقاله', 'آیا از حذف «' + (a ? a.title : '') + '» مطمئن هستید؟ این عملیات قابل بازگشت نیست.', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/cms/articles/' + encodeURIComponent(id)).then(function () {
            state.articles = state.articles.filter(function (x) { return x.id !== id; });
            U.toast('مقاله حذف شد', 'success');
            loadAll(false);
          }).catch(handleError);
        });
        return;
      }
      if (action === 'service-add') { openServiceForm(null); return; }
      if (action === 'service-edit') { openServiceForm(state.services.filter(function (s) { return s.id === id; })[0]); return; }
      if (action === 'service-delete') {
        var sv = state.services.filter(function (x) { return x.id === id; })[0];
        confirmDialog('حذف خدمت', 'آیا از حذف «' + (sv ? sv.title : '') + '» مطمئن هستید؟', 'حذف کنم').then(function (ok) {
          if (!ok) return;
          AJ.api.del('/api/cms/services/' + encodeURIComponent(id)).then(function () {
            state.services = state.services.filter(function (x) { return x.id !== id; });
            U.toast('خدمت حذف شد', 'success');
            loadAll(false);
          }).catch(handleError);
        });
      }
    });

    // منوی کناری موبایل
    var sidebar = document.getElementById('panelSidebar');
    var overlay = document.getElementById('sidebarOverlay');
    var toggle = document.getElementById('sidebarToggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = !sidebar.classList.contains('is-open');
        sidebar.classList.toggle('is-open', open);
        overlay.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
      });
    }
    if (overlay) overlay.addEventListener('click', closeSidebar);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sidebar && sidebar.classList.contains('is-open')) closeSidebar();
    });

    document.getElementById('refreshBtn').addEventListener('click', function () { loadAll(true); });
    document.getElementById('logoutBtn').addEventListener('click', function () {
      AJ.api.logout().then(function () { window.location.replace('/login'); }).catch(function () { window.location.replace('/login'); });
    });
    document.getElementById('panelModalClose').addEventListener('click', function () {
      if (state.modal) state.modal.close();
    });
  }

  function closeSidebar() {
    var sidebar = document.getElementById('panelSidebar');
    var overlay = document.getElementById('sidebarOverlay');
    var toggle = document.getElementById('sidebarToggle');
    if (!sidebar) return;
    sidebar.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-open');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  /* ---------- تم ---------- */
  function initTheme() {
    var saved = U.storage.get(THEME_KEY, 'dark');
    applyTheme(saved === 'light' ? 'light' : 'dark');
    U.$$('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        applyTheme(next);
      });
    });
  }
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    U.storage.set(THEME_KEY, theme);
    U.$$('[data-theme-toggle]').forEach(function (btn) {
      var isLight = theme === 'light';
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('aria-label', isLight ? 'تغییر به حالت تاریک' : 'تغییر به حالت روشن');
      btn.innerHTML = U.icon(isLight ? 'moon' : 'sun', 19);
    });
  }

  function initPanel() {
    modalEl = document.getElementById('panelModal');
    modalTitleEl = document.getElementById('panelModalTitle');
    modalBodyEl = document.getElementById('panelModalBody');
    contentEl = document.getElementById('panelContent');

    var user = AJ.api.user || { username: 'admin', displayName: 'مدیر سایت' };
    document.getElementById('panelUserName').textContent = user.displayName || 'مدیر سایت';
    document.getElementById('panelUserRole').textContent = user.username || 'admin';

    document.getElementById('panelLoading').hidden = true;
    document.getElementById('panelApp').hidden = false;

    initTheme();
    bindEvents();
    loadAll(false);
  }

  function boot() {
    AJ.api.me().then(function () { initPanel(); }).catch(function () {
      window.location.replace('/login?next=/admin');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
