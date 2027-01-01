/* صفحه جزئیات مقاله — محتوای Markdown رندرشده در سرور + مقالات مرتبط */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  function slugFromPath() {
    var parts = window.location.pathname.split('/').filter(Boolean);
    return decodeURIComponent(parts[1] || '');
  }

  AJ.pages.article = function (settings) {
    var root = document.getElementById('articleRoot');
    if (!root) return;
    var slug = slugFromPath();
    if (!slug) {
      root.innerHTML = C.empty('مقاله‌ای انتخاب نشده است', 'از فهرست مقالات یک مطلب را انتخاب کنید.');
      return;
    }

    AJ.api.public.article(slug).then(function (data) {
      var a = data.article;
      var related = data.related || [];
      var cats = settings.articleCategories || [];
      var catLabel = C.labelOf(cats, a.category, 'مقاله');
      var catUrl = '/articles?category=' + encodeURIComponent(a.category);

      root.innerHTML =
        '<nav aria-label="مسیر صفحه"><ol class="breadcrumbs"><li><a href="/">خانه</a></li><li><a href="/articles">مقالات</a></li><li aria-current="page">' + U.escapeHtml(a.title) + '</li></ol></nav>' +
        '<div class="article-layout">' +
          '<article>' +
            '<header class="article-header">' +
              '<span class="badge badge-accent">' + U.escapeHtml(catLabel) + '</span>' +
              '<h1>' + U.escapeHtml(a.title) + '</h1>' +
              '<div class="article-meta">' +
                '<span>' + U.icon('calendar', 13) + U.escapeHtml(U.formatDate(a.publishedAt || a.createdAt)) + '</span>' +
                '<span>' + U.icon('clock', 13) + U.toFa(a.readingMinutes) + ' دقیقه مطالعه</span>' +
                '<span>' + U.icon('eye', 13) + U.toFa(a.views) + ' بازدید</span>' +
              '</div>' +
              (a.excerpt ? '<p style="color:var(--text-muted);font-size:var(--fs-md);line-height:1.95">' + U.escapeHtml(a.excerpt) + '</p>' : '') +
            '</header>' +
            (a.cover ? '<img class="article-hero-img" src="' + U.escapeHtml(a.cover) + '" alt="' + U.escapeHtml(a.title) + '" />' : '') +
            '<div class="prose">' + a.contentHtml + '</div>' +
            (a.tags && a.tags.length ? '<div class="modal-meta" style="margin-top:24px">' + a.tags.map(function (t) { return '<span class="tag">#' + U.escapeHtml(t) + '</span>'; }).join('') + '</div>' : '') +
          '</article>' +
          '<aside class="article-aside" aria-label="بخش‌های کنار مقاله">' +
            (related.length ? '<div class="aside-card"><h3>مقالات مرتبط</h3><ul>' + related.map(function (r) {
              return '<li><a href="/articles/' + encodeURIComponent(r.slug) + '">' + U.escapeHtml(r.title) + '</a></li>';
            }).join('') + '</ul></div>' : '') +
            '<div class="aside-card"><h3>دسته‌بندی‌ها</h3><ul>' + cats.map(function (c) {
              return '<li><a href="/articles?category=' + encodeURIComponent(c.id) + '">' + U.escapeHtml(c.label) + '</a></li>';
            }).join('') + '</ul></div>' +
            '<div class="aside-cta"><h3>پروژه‌ای در ذهن دارید؟</h3><p>برای مشاوره و برآورد هزینه، سفارش خود را ثبت کنید.</p><a class="btn btn-primary btn-block" href="/order">ثبت سفارش پروژه</a></div>' +
          '</aside>' +
        '</div>' +
        (related.length ? '<section class="section" style="padding-bottom:0" aria-labelledby="relatedTitle"><div class="section-head"><div><span class="section-kicker">بیشتر بخوانید</span><h2 class="section-title" id="relatedTitle" style="font-size:var(--fs-xl)">مقالات مرتبط</h2></div></div><div class="article-grid">' +
          related.map(function (r) { return C.articleCard(r, cats); }).join('') + '</div></section>' : '');

      document.title = a.title + ' | ' + ((settings.site && settings.site.name) || 'مقالات');
      if (AJ.tracker) AJ.tracker.articleView(a.slug);
    }).catch(function (err) {
      root.innerHTML = '<div class="empty" style="padding:80px 20px">' + U.icon('file', 42) +
        '<strong>' + (err && err.status === 404 ? 'مقاله مورد نظر پیدا نشد' : 'دریافت مقاله ناموفق بود') + '</strong>' +
        '<span style="display:block;margin-bottom:18px">ممکن است آدرس تغییر کرده باشد یا مقاله حذف شده باشد.</span>' +
        '<a class="btn btn-primary" href="/articles">بازگشت به فهرست مقالات</a></div>';
    });
  };
})(window, document);
