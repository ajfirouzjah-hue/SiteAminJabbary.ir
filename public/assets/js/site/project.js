/* صفحه جزئیات نمونه‌کار — چالش، راه‌حل، ابزارها و پروژه‌های مرتبط */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  var CATEGORY_TO_SERVICE = {
    web: 'طراحی وب‌سایت / وب‌اپلیکیشن',
    game: 'طراحی UI بازی و دارایی تعاملی',
    graphic: 'طراحی گرافیک، هویت بصری و بنر',
    art3d: 'عکاسی، روتوش و مدل‌سازی سه‌بعدی'
  };

  AJ.pages.project = function (settings) {
    var root = document.getElementById('projectRoot');
    if (!root) return;
    var parts = window.location.pathname.split('/').filter(Boolean);
    var slug = decodeURIComponent(parts[1] || '');
    if (!slug) {
      root.innerHTML = C.empty('نمونه‌کاری انتخاب نشده است', 'از فهرست نمونه‌کارها یک پروژه را انتخاب کنید.');
      return;
    }

    AJ.api.public.project(slug).then(function (data) {
      var p = data.project;
      var related = data.related || [];
      var categories = settings.categories || [];
      var catLabel = C.labelOf(categories, p.category, 'نمونه‌کار');
      var visual = p.image
        ? '<img src="' + U.escapeHtml(p.image) + '" alt="' + U.escapeHtml(p.title) + '" />'
        : U.icon(p.icon || 'layout', 72);
      var tools = (p.tools || []).map(function (t) { return '<span class="tag">' + U.escapeHtml(t) + '</span>'; }).join('');
      var orderService = CATEGORY_TO_SERVICE[p.category] || '';

      root.innerHTML =
        '<nav aria-label="مسیر صفحه"><ol class="breadcrumbs"><li><a href="/">خانه</a></li><li><a href="/portfolio">نمونه‌کارها</a></li><li aria-current="page">' + U.escapeHtml(p.title) + '</li></ol></nav>' +
        '<div class="service-layout">' +
          '<article>' +
            '<div class="modal-visual" style="height:240px;background:' + U.escapeHtml(p.accent || 'var(--surface-3)') + '">' + visual + '</div>' +
            '<div class="modal-meta">' +
              '<span class="badge badge-accent">' + U.escapeHtml(catLabel) + '</span>' +
              (p.year ? '<span class="badge">' + U.escapeHtml(p.year) + '</span>' : '') +
              (p.role ? '<span class="badge badge-gold">' + U.escapeHtml(p.role) + '</span>' : '') +
            '</div>' +
            '<h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:900;line-height:1.6;margin-bottom:14px">' + U.escapeHtml(p.title) + '</h1>' +
            (p.summary ? '<p style="color:var(--text-muted);font-size:var(--fs-md);line-height:2;margin-bottom:26px">' + U.escapeHtml(p.summary) + '</p>' : '') +
            (p.challenge ? '<div class="modal-section" style="margin-bottom:22px"><h4 style="font-size:var(--fs-base);font-weight:800;color:var(--accent);margin-bottom:8px">چالش پروژه</h4><p style="color:var(--text-muted);line-height:2">' + U.escapeHtml(p.challenge) + '</p></div>' : '') +
            (p.solution ? '<div class="modal-section" style="margin-bottom:22px"><h4 style="font-size:var(--fs-base);font-weight:800;color:var(--accent);margin-bottom:8px">راه‌حل و اجرا</h4><p style="color:var(--text-muted);line-height:2">' + U.escapeHtml(p.solution) + '</p></div>' : '') +
            (tools ? '<div class="modal-section"><h4 style="font-size:var(--fs-base);font-weight:800;color:var(--accent);margin-bottom:8px">ابزارها و تخصص‌ها</h4><div class="modal-meta" style="margin:0">' + tools + '</div></div>' : '') +
          '</article>' +
          '<aside class="service-side" aria-label="اطلاعات پروژه">' +
            '<div class="price-box">' +
              '<span class="price-label">دسته‌بندی</span>' +
              '<div class="price-value" style="font-size:1.05rem">' + U.escapeHtml(catLabel) + '</div>' +
              '<div class="price-meta">' +
                (p.year ? '<span>سال اجرا: ' + U.escapeHtml(p.year) + '</span>' : '') +
                (p.role ? '<span>نقش: ' + U.escapeHtml(p.role) + '</span>' : '') +
              '</div>' +
              '<a class="btn btn-primary btn-block" href="/order' + (orderService ? '?service=' + encodeURIComponent(orderService) : '') + '" data-track-cta="project_order">سفارش پروژه مشابه</a>' +
              (p.link ? '<a class="btn btn-outline btn-block" style="margin-top:8px" href="' + U.escapeHtml(p.link) + '" target="_blank" rel="noopener noreferrer">مشاهده نمونه زنده ' + U.icon('external', 14) + '</a>' : '') +
            '</div>' +
            '<div class="aside-card"><h3>می‌خواهید بیشتر بدانید؟</h3><p style="font-size:var(--fs-sm);color:var(--text-muted);margin-bottom:12px">سوالی درباره این پروژه یا پروژه مشابه دارید؟ پیام بدهید.</p><a class="btn btn-outline btn-block" href="/contact">تماس با من</a></div>' +
          '</aside>' +
        '</div>' +
        (related.length ? '<section class="section" style="padding-bottom:0" aria-labelledby="relatedProjectsTitle"><div class="section-head"><div><span class="section-kicker">پروژه‌های مرتبط</span><h2 class="section-title" id="relatedProjectsTitle" style="font-size:var(--fs-xl)">نمونه‌کارهای مشابه</h2></div></div><div class="portfolio-grid">' +
          related.map(function (r) { return C.projectCard(r, categories); }).join('') + '</div></section>' : '');

      document.title = p.title + ' | ' + ((settings.site && settings.site.name) || 'نمونه‌کار');
      if (AJ.tracker) AJ.tracker.projectView(p.slug, p.category);
    }).catch(function (err) {
      root.innerHTML = '<div class="empty" style="padding:80px 20px">' + U.icon('inbox', 42) +
        '<strong>' + (err && err.status === 404 ? 'نمونه‌کار مورد نظر پیدا نشد' : 'دریافت نمونه‌کار ناموفق بود') + '</strong>' +
        '<span style="display:block;margin-bottom:18px">ممکن است آدرس تغییر کرده باشد یا پروژه حذف شده باشد.</span>' +
        '<a class="btn btn-primary" href="/portfolio">بازگشت به نمونه‌کارها</a></div>';
    });
  };
})(window, document);
