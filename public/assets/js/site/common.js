/* ==========================================================================
   هسته مشترک سایت — تم، هدر/فوتر پویا از تنظیمات، منوی موبایل و راه‌انداز صفحات
   ========================================================================== */
(function (window, document) {
  'use strict';

  var AJ = (window.AJ = window.AJ || {});
  var U = AJ.utils;
  var THEME_KEY = 'aj_theme';
  var settings = null;
  var page = 'home';

  AJ.pages = AJ.pages || {};

  /* ---------- تم ---------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    U.storage.set(THEME_KEY, theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f7fa' : '#080d12');
    U.$$('[data-theme-toggle]').forEach(function (btn) {
      var isLight = theme === 'light';
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('aria-label', isLight ? 'تغییر به حالت تاریک' : 'تغییر به حالت روشن');
      btn.setAttribute('title', isLight ? 'حالت تاریک' : 'حالت روشن');
      btn.innerHTML = U.icon(isLight ? 'moon' : 'sun', 19);
    });
  }

  function initTheme() {
    var saved = U.storage.get(THEME_KEY, 'dark');
    applyTheme(saved === 'light' ? 'light' : 'dark');
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-theme-toggle]') : null;
      if (!btn) return;
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
    });
  }

  /* ---------- هدر ---------- */
  function navItems() {
    return [
      { href: '/', label: 'خانه', key: 'home' },
      { href: '/portfolio', label: 'نمونه‌کارها', key: 'portfolio' },
      { href: '/services', label: 'خدمات', key: 'services' },
      { href: '/products', label: 'محصولات', key: 'products' },
      { href: '/articles', label: 'مقالات', key: 'articles' },
      { href: '/about', label: 'درباره من', key: 'about' },
      { href: '/contact', label: 'تماس با من', key: 'contact' }
    ];
  }

  function activeKey() {
    if (page === 'project') return 'portfolio';
    if (page === 'article') return 'articles';
    if (page === 'service') return 'services';
    if (page === 'product') return 'products';
    if (page === 'page') return '';
    return page;
  }

  function renderHeader(site) {
    var host = document.getElementById('siteHeader');
    if (!host) return;
    site = site || {};
    var active = activeKey();
    var name = site.name || 'امین جباری فیروزجاه';
    var role = site.role || 'طراح UI/UX، وب و گرافیک';
    var links = navItems().map(function (it) {
      var isActive = it.key === active;
      return '<li><a href="' + it.href + '"' + (isActive ? ' class="is-active" aria-current="page"' : '') + '>' + U.escapeHtml(it.label) + '</a></li>';
    }).join('');
    var mobileLinks = navItems().map(function (it) {
      var isActive = it.key === active;
      return '<li><a href="' + it.href + '"' + (isActive ? ' class="is-active" aria-current="page"' : '') + '>' + U.escapeHtml(it.label) + '</a></li>';
    }).join('');

    host.innerHTML =
      '<header class="site-header">' +
        '<div class="container nav-inner">' +
          '<a class="brand" href="/" aria-label="' + U.escapeHtml(name) + ' — خانه">' +
            '<span class="brand-mark" dir="ltr" aria-hidden="true">' + U.escapeHtml(site.initials || 'AJ') + '</span>' +
            '<span class="brand-text">' + U.escapeHtml(name) + '<small>' + U.escapeHtml(role) + '</small></span>' +
          '</a>' +
          '<nav aria-label="ناوبری اصلی"><ul class="nav-links">' + links + '</ul></nav>' +
          '<div class="nav-actions">' +
            '<button type="button" class="icon-btn" data-theme-toggle aria-label="تغییر حالت روشن و تاریک" aria-pressed="false"></button>' +
            '<a class="btn btn-primary btn-sm nav-order" href="/order" data-track-cta="header_order">ثبت سفارش</a>' +
            '<button type="button" class="icon-btn menu-toggle" id="menuToggle" aria-label="باز کردن منو" aria-expanded="false" aria-controls="mobileNav">' + U.icon('menu', 20) + '</button>' +
          '</div>' +
        '</div>' +
        '<nav class="mobile-nav" id="mobileNav" aria-label="ناوبری موبایل" hidden>' +
          '<ul>' + mobileLinks +
            '<li><a href="/order" class="is-cta">ثبت سفارش پروژه</a></li>' +
            '<li><a href="/login">ورود مدیریت</a></li>' +
          '</ul>' +
        '</nav>' +
      '</header>';

    var current = U.storage.get(THEME_KEY, 'dark');
    applyTheme(current === 'light' ? 'light' : 'dark');
    initMobileNav();
  }

  function initMobileNav() {
    var toggle = document.getElementById('menuToggle');
    var nav = document.getElementById('mobileNav');
    if (!toggle || !nav) return;
    function setOpen(open) {
      nav.hidden = !open;
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
      toggle.innerHTML = U.icon(open ? 'x' : 'menu', 20);
    }
    toggle.addEventListener('click', function () { setOpen(nav.hidden); });
    U.$$('a', nav).forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !nav.hidden) { setOpen(false); toggle.focus(); }
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 900 && !nav.hidden) setOpen(false); });
  }

  /* ---------- فوتر ---------- */
  function renderFooter(site) {
    var host = document.getElementById('siteFooter');
    if (!host) return;
    site = site || {};
    var contacts = Array.isArray(site.contacts) ? site.contacts : [];
    var contactHtml = contacts.slice(0, 4).map(function (c) {
      var external = /^https?:/.test(c.href || '');
      return '<li><a href="' + U.escapeHtml(c.href || '#') + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + U.escapeHtml(c.label + ': ' + c.value) + '</a></li>';
    }).join('');
    var year;
    try { year = new Intl.DateTimeFormat('fa-IR', { year: 'numeric' }).format(new Date()); } catch (e) { year = '۱۴۰۵'; }
    var pageLinks = (settings && Array.isArray(settings.pages) ? settings.pages : []).map(function (p) {
      return '<li><a href="/pages/' + encodeURIComponent(p.slug) + '">' + U.escapeHtml(p.title) + '</a></li>';
    }).join('');

    host.innerHTML =
      '<footer class="site-footer">' +
        '<div class="container">' +
          '<div class="footer-grid">' +
            '<div class="footer-about">' +
              '<a class="brand" href="/" aria-label="' + U.escapeHtml(site.name || 'خانه') + '">' +
                '<span class="brand-mark" dir="ltr" aria-hidden="true">' + U.escapeHtml(site.initials || 'AJ') + '</span>' +
                '<span class="brand-text">' + U.escapeHtml(site.name || 'امین جباری فیروزجاه') + '<small>' + U.escapeHtml(site.role || '') + '</small></span>' +
              '</a>' +
              '<p>' + U.escapeHtml(site.tagline || 'طراحی محصول و رابط کاربری، وب‌سایت، هویت بصری و دارایی‌های تعاملی برای کسب‌وکارها و تیم‌های محصول.') + '</p>' +
            '</div>' +
            '<div class="footer-col"><h3>دسترسی سریع</h3><ul>' +
              '<li><a href="/portfolio">نمونه‌کارها</a></li>' +
              '<li><a href="/services">خدمات</a></li>' +
              '<li><a href="/products">محصولات</a></li>' +
              '<li><a href="/articles">مقالات</a></li>' +
              '<li><a href="/about">درباره من</a></li>' +
              '<li><a href="/order">ثبت سفارش</a></li>' +
              '<li><a href="/contact">تماس با من</a></li>' +
              pageLinks +
            '</ul></div>' +
            '<div class="footer-col"><h3>راه‌های ارتباطی</h3><ul>' + contactHtml + '</ul></div>' +
          '</div>' +
          '<div class="footer-bottom">' +
            '<span>&copy; ' + year + ' — طراحی و توسعه توسط <strong>' + U.escapeHtml(site.name || 'امین جباری فیروزجاه') + '</strong>. تمامی حقوق محفوظ است.</span>' +
            '<span><a href="/login">ورود مدیریت</a></span>' +
          '</div>' +
        '</div>' +
      '</footer>';
  }

  /* ---------- کپی و لینک‌های تماس ---------- */
  function initCopy() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (btn) U.copyText(btn.getAttribute('data-copy'));
    });
    // رهگیری کلیک روی کارت نمونه‌کار و مقاله
    document.addEventListener('click', function (e) {
      if (!AJ.tracker || !e.target.closest) return;
      var p = e.target.closest('[data-project]');
      if (p) AJ.tracker.projectView(p.getAttribute('data-project'), p.getAttribute('data-category') || '');
      var a = e.target.closest('[data-article]');
      if (a) AJ.tracker.articleView(a.getAttribute('data-article'));
      var pr = e.target.closest('[data-product]');
      if (pr) AJ.tracker.productView(pr.getAttribute('data-product'));
    });
  }

  function showLoadError(err, containerId) {
    var box = document.getElementById(containerId || 'pageAlert');
    if (!box) return;
    box.innerHTML = '<div class="alert-box">' + U.icon('alert', 18) + '<span>' + U.escapeHtml(err && err.message ? err.message : 'خطا در دریافت اطلاعات') + '</span></div>';
    box.hidden = false;
  }

  function site() { return settings || {}; }

  function boot() {
    page = document.body.getAttribute('data-page') || 'home';
    initTheme();
    renderHeader(null);
    renderFooter(null);
    initCopy();
    if (AJ.tracker) AJ.tracker.init(page);

    AJ.api.public.site().then(function (data) {
      settings = data || {};
      renderHeader(settings.site || {});
      renderFooter(settings.site || {});
      runPage(settings);
    }).catch(function (err) {
      // اگر تنظیمات دریافت نشد، باز هم صفحه را با داده پیش‌فرض تلاش می‌کنیم
      runPage({});
      if (err && err.status && err.status !== 401) showLoadError(err);
    });
  }

  function runPage(data) {
    var fn = AJ.pages[page];
    if (typeof fn === 'function') {
      try { fn(data); } catch (err) { console.error('[page]', err); }
    }
  }

  AJ.common = { site: site, showLoadError: showLoadError, boot: boot };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
