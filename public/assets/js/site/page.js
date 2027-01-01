/* صفحه سفارشی (قوانین، پرسش‌های متداول و …) با محتوای بلوکی */
(function (window, document) {
  'use strict';
  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  AJ.pages.page = function (settings) {
    var root = document.getElementById('pageRoot');
    if (!root) return;
    var parts = window.location.pathname.split('/').filter(Boolean);
    var slug = decodeURIComponent(parts[1] || '');
    if (!slug) { root.innerHTML = C.empty('صفحه‌ای انتخاب نشده است', 'از پیوندهای فوتر یک صفحه را انتخاب کنید.'); return; }

    AJ.api.public.page(slug).then(function (data) {
      var pg = data.page;
      root.innerHTML =
        '<nav aria-label="مسیر صفحه"><ol class="breadcrumbs"><li><a href="/">خانه</a></li><li aria-current="page">' + U.escapeHtml(pg.title) + '</li></ol></nav>' +
        '<header class="article-header">' +
          '<h1>' + U.escapeHtml(pg.title) + '</h1>' +
          (pg.excerpt ? '<p style="color:var(--text-muted);font-size:var(--fs-md);line-height:1.95">' + U.escapeHtml(pg.excerpt) + '</p>' : '') +
        '</header>' +
        '<div class="prose blocks" style="max-width:820px">' + (pg.blocksHtml || '<p>محتوایی برای این صفحه ثبت نشده است.</p>') + '</div>' +
        '<div class="cta-band" style="margin-top:40px">' +
          '<div><h2>سوال دیگری دارید؟</h2><p>از صفحه تماس پیام بدهید یا سفارش خود را ثبت کنید.</p></div>' +
          '<div class="hero-ctas" style="margin:0"><a class="btn btn-primary btn-lg" href="/order">ثبت سفارش پروژه</a><a class="btn btn-outline btn-lg" href="/contact">تماس با من</a></div>' +
        '</div>';
      document.title = pg.title + ' | ' + ((settings.site && settings.site.name) || '');
    }).catch(function (err) {
      root.innerHTML = '<div class="empty" style="padding:80px 20px">' + U.icon('file', 42) +
        '<strong>' + (err && err.status === 404 ? 'صفحه مورد نظر پیدا نشد' : 'دریافت صفحه ناموفق بود') + '</strong>' +
        '<span style="display:block;margin-bottom:18px">ممکن است آدرس تغییر کرده باشد یا صفحه حذف شده باشد.</span>' +
        '<a class="btn btn-primary" href="/">بازگشت به صفحه اصلی</a></div>';
    });
  };
})(window, document);
