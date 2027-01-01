/* فهرست مقالات — فیلتر دسته، جستجو و بارگذاری تدریجی */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  AJ.pages.articles = function (settings) {
    var grid = document.getElementById('articlesGrid');
    var bar = document.getElementById('articleFilters');
    var search = document.getElementById('articleSearch');
    var countEl = document.getElementById('articlesCount');
    var moreBtn = document.getElementById('loadMoreArticles');
    if (!grid) return;

    var cats = settings.articleCategories || [];
    var state = { category: 'all', q: '', limit: 9, offset: 0, total: 0 };

    function renderFilters() {
      var html = '<button type="button" class="filter-btn" data-cat="all" aria-pressed="true">همه مقالات</button>' +
        cats.map(function (c) { return '<button type="button" class="filter-btn" data-cat="' + U.escapeHtml(c.id) + '" aria-pressed="false">' + U.escapeHtml(c.label) + '</button>'; }).join('');
      bar.innerHTML = html;
      U.$$('.filter-btn', bar).forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.category = btn.getAttribute('data-cat');
          U.$$('.filter-btn', bar).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === state.category)); });
          load(true);
        });
      });
    }

    function load(reset) {
      if (reset) { state.offset = 0; grid.innerHTML = C.loading('در حال بارگذاری مقالات…'); }
      var params = { limit: state.limit, offset: state.offset };
      if (state.category !== 'all') params.category = state.category;
      if (state.q) params.q = state.q;

      AJ.api.public.articles(params).then(function (data) {
        var items = data.items || [];
        state.total = data.total || 0;
        if (reset) {
          grid.innerHTML = items.length
            ? items.map(function (a) { return C.articleCard(a, cats); }).join('')
            : C.empty('مقاله‌ای یافت نشد', 'عبارت جستجو یا دسته را تغییر دهید.');
        } else if (items.length) {
          grid.insertAdjacentHTML('beforeend', items.map(function (a) { return C.articleCard(a, cats); }).join(''));
        }
        state.offset += items.length;
        if (countEl) countEl.textContent = U.toFa(state.total) + ' مقاله' + (state.q ? ' برای «' + state.q + '»' : '');
        if (moreBtn) moreBtn.hidden = state.offset >= state.total;
      }).catch(function (err) {
        grid.innerHTML = C.empty('دریافت مقالات ناموفق بود', 'لطفاً دوباره تلاش کنید.');
        AJ.common.showLoadError(err);
      });
    }

    renderFilters();
    load(true);

    if (search) {
      search.addEventListener('input', U.debounce(function () {
        state.q = search.value.trim();
        load(true);
      }, 300));
    }
    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        moreBtn.disabled = true;
        moreBtn.textContent = 'در حال بارگذاری…';
        var done = function () { moreBtn.disabled = false; moreBtn.textContent = 'نمایش مقالات بیشتر'; };
        load(false);
        window.setTimeout(done, 600);
      });
    }
  };
})(window, document);
