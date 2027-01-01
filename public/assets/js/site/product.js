/* صفحه محصول — محتوای بلوکی، امکانات، قیمت و محصولات مرتبط */
(function (window, document) {
  'use strict';
  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  AJ.pages.product = function (settings) {
    var root = document.getElementById('productRoot');
    if (!root) return;
    var parts = window.location.pathname.split('/').filter(Boolean);
    var slug = decodeURIComponent(parts[1] || '');
    if (!slug) { root.innerHTML = C.empty('محصولی انتخاب نشده است', 'از فهرست محصولات یک مورد را انتخاب کنید.'); return; }

    AJ.api.public.product(slug).then(function (data) {
      var p = data.product;
      var related = data.related || [];
      var features = (p.features || []).map(function (f) {
        return '<li>' + U.icon('check-circle', 18) + '<span>' + U.escapeHtml(f) + '</span></li>';
      }).join('');
      var visual = p.cover
        ? '<img src="' + U.escapeHtml(p.cover) + '" alt="' + U.escapeHtml(p.title) + '" class="product-cover-img" />'
        : '';

      root.innerHTML =
        '<nav aria-label="مسیر صفحه"><ol class="breadcrumbs"><li><a href="/">خانه</a></li><li><a href="/products">محصولات</a></li><li aria-current="page">' + U.escapeHtml(p.title) + '</li></ol></nav>' +
        '<div class="service-layout">' +
          '<article>' +
            '<div class="product-hero-visual" style="' + (visual ? '' : 'background:linear-gradient(135deg, var(--accent-soft), transparent 60%), var(--surface-2)') + '">' +
              (visual || U.icon(p.icon || 'cube', 72)) +
            '</div>' +
            '<div class="modal-meta">' +
              '<span class="badge badge-accent">' + U.escapeHtml(C.productCategoryLabel(p.category)) + '</span>' +
              '<span class="badge">' + U.toFa(p.views || 0) + ' بازدید</span>' +
              (p.featured ? '<span class="badge badge-gold">محصول ویژه</span>' : '') +
            '</div>' +
            '<h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:900;line-height:1.6;margin-bottom:12px">' + U.escapeHtml(p.title) + '</h1>' +
            (p.subtitle ? '<p style="color:var(--text-muted);font-size:var(--fs-md);line-height:2;margin-bottom:26px">' + U.escapeHtml(p.subtitle) + '</p>' : '') +
            (features ? '<div class="modal-section" style="margin-bottom:26px"><h2 style="font-size:1.1rem;font-weight:800;margin-bottom:14px">امکانات و ویژگی‌ها</h2><ul class="feature-list">' + features + '</ul></div>' : '') +
            (p.blocksHtml ? '<div class="prose blocks">' + p.blocksHtml + '</div>' : '') +
          '</article>' +
          '<aside class="service-side" aria-label="اطلاعات خرید">' +
            '<div class="price-box">' +
              '<span class="price-label">قیمت</span>' +
              '<div class="price-value">' + U.escapeHtml(C.productPrice(p)) + '</div>' +
              '<div class="price-meta"><span>برای دریافت جزئیات و هماهنگی خرید پیام بدهید.</span></div>' +
              '<a class="btn btn-primary btn-block" href="' + U.escapeHtml(p.ctaHref || '/order') + '" data-track-cta="product_cta">' + U.escapeHtml(p.ctaLabel || 'ثبت سفارش') + '</a>' +
              '<a class="btn btn-outline btn-block" style="margin-top:8px" href="/contact">پرسش و مشاوره</a>' +
            '</div>' +
            '<div class="aside-card"><h3>محصولات دیگر</h3><ul>' +
              (related.length ? related.map(function (r) { return '<li><a href="/products/' + encodeURIComponent(r.slug) + '">' + U.escapeHtml(r.title) + '</a></li>'; }).join('') : '<li><a href="/products">مشاهده همه محصولات</a></li>') +
            '</ul></div>' +
          '</aside>' +
        '</div>' +
        (related.length ? '<section class="section" style="padding-bottom:0" aria-labelledby="relatedProductsTitle"><div class="section-head"><div><span class="section-kicker">محصولات مرتبط</span><h2 class="section-title" id="relatedProductsTitle" style="font-size:var(--fs-xl)">شاید این‌ها هم به کارتان بیاید</h2></div></div><div class="product-grid">' +
          related.map(C.productCard).join('') + '</div></section>' : '');

      document.title = p.title + ' | ' + ((settings.site && settings.site.name) || 'محصولات');
      if (AJ.tracker) AJ.tracker.productView(p.slug);
    }).catch(function (err) {
      root.innerHTML = '<div class="empty" style="padding:80px 20px">' + U.icon('cube', 42) +
        '<strong>' + (err && err.status === 404 ? 'محصول مورد نظر پیدا نشد' : 'دریافت محصول ناموفق بود') + '</strong>' +
        '<span style="display:block;margin-bottom:18px">ممکن است آدرس تغییر کرده باشد یا محصول حذف شده باشد.</span>' +
        '<a class="btn btn-primary" href="/products">بازگشت به محصولات</a></div>';
    });
  };
})(window, document);
