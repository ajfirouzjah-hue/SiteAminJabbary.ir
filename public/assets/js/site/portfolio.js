/* صفحه نمونه‌کارها — فیلتر دسته‌بندی از تنظیمات و فهرست پروژه‌های منتشرشده */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  AJ.pages.portfolio = function (settings) {
    var grid = document.getElementById('portfolioGrid');
    var bar = document.getElementById('portfolioFilters');
    var countEl = document.getElementById('portfolioCount');
    if (!grid) return;
    var categories = settings.categories || [];
    var projects = [];
    var active = 'all';

    function apply() {
      var visible = 0;
      U.$$('.project-card', grid).forEach(function (card) {
        var show = active === 'all' || card.getAttribute('data-category') === active;
        card.hidden = !show;
        if (show) visible += 1;
      });
      if (countEl) countEl.textContent = U.toFa(visible) + ' نمونه‌کار';
      var empty = document.getElementById('portfolioEmpty');
      if (empty) empty.hidden = visible !== 0;
    }

    function renderFilters() {
      var html = '<button type="button" class="filter-btn" data-filter="all" aria-pressed="' + (active === 'all') + '">همه نمونه‌کارها</button>';
      categories.forEach(function (c) {
        var count = projects.filter(function (p) { return p.category === c.id; }).length;
        if (!count) return;
        html += '<button type="button" class="filter-btn" data-filter="' + U.escapeHtml(c.id) + '" aria-pressed="' + (active === c.id) + '">' +
          U.escapeHtml(c.label) + ' <span aria-hidden="true">(' + U.toFa(count) + ')</span></button>';
      });
      bar.innerHTML = html;
      U.$$('.filter-btn', bar).forEach(function (btn) {
        btn.addEventListener('click', function () {
          active = btn.getAttribute('data-filter');
          U.$$('.filter-btn', bar).forEach(function (b) {
            b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === active));
          });
          apply();
          if (AJ.tracker) AJ.tracker.filter(active);
        });
      });
    }

    var initial = new URLSearchParams(window.location.search).get('category');
    if (initial && categories.some(function (c) { return c.id === initial; })) active = initial;

    AJ.api.public.projects().then(function (list) {
      projects = list;
      grid.innerHTML = projects.length
        ? projects.map(function (p) { return C.projectCard(p, categories); }).join('') + '<div class="empty" id="portfolioEmpty" hidden><strong>نمونه‌کاری در این دسته وجود ندارد</strong><span>دسته دیگری را انتخاب کنید.</span></div>'
        : C.empty('هنوز نمونه‌کاری منتشر نشده است', 'به‌زودی پروژه‌های جدید اضافه می‌شوند.');
      renderFilters();
      apply();
    }).catch(function (err) {
      grid.innerHTML = C.empty('دریافت نمونه‌کارها ناموفق بود', 'لطفاً صفحه را دوباره بارگذاری کنید.');
      AJ.common.showLoadError(err);
    });
  };
})(window, document);
