/* صفحه جزئیات خدمت — شرح کامل، ویژگی‌ها، قیمت پایه و خدمات دیگر */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  AJ.pages.service = function (settings) {
    var root = document.getElementById('serviceRoot');
    if (!root) return;
    var parts = window.location.pathname.split('/').filter(Boolean);
    var slug = decodeURIComponent(parts[1] || '');
    if (!slug) {
      root.innerHTML = C.empty('خدمتی انتخاب نشده است', 'از فهرست خدمات یک مورد را انتخاب کنید.');
      return;
    }

    AJ.api.public.service(slug).then(function (data) {
      var s = data.service;
      var others = data.others || [];
      var features = (s.features || []).map(function (f) {
        return '<li>' + U.icon('check-circle', 18) + '<span>' + U.escapeHtml(f) + '</span></li>';
      }).join('');

      root.innerHTML =
        '<nav aria-label="مسیر صفحه"><ol class="breadcrumbs"><li><a href="/">خانه</a></li><li><a href="/services">خدمات</a></li><li aria-current="page">' + U.escapeHtml(s.title) + '</li></ol></nav>' +
        '<div class="service-layout">' +
          '<article>' +
            '<div class="service-icon" aria-hidden="true" style="width:54px;height:54px;margin-bottom:16px">' + U.icon(s.icon || 'layout', 26) + '</div>' +
            '<h1 style="font-size:clamp(1.5rem,3vw,2.1rem);font-weight:900;line-height:1.6;margin-bottom:12px">' + U.escapeHtml(s.title) + '</h1>' +
            '<p style="color:var(--text-muted);font-size:var(--fs-md);line-height:2;margin-bottom:26px">' + U.escapeHtml(s.summary || '') + '</p>' +
            (features ? '<div class="modal-section" style="margin-bottom:28px"><h2 style="font-size:1.15rem;font-weight:800;margin-bottom:14px">این خدمت شامل چه چیزهایی است؟</h2><ul class="feature-list">' + features + '</ul></div>' : '') +
            (s.descriptionHtml ? '<div class="prose">' + s.descriptionHtml + '</div>' : '') +
          '</article>' +
          '<aside class="service-side" aria-label="خلاصه خدمت">' +
            '<div class="price-box">' +
              '<span class="price-label">شروع قیمت</span>' +
              '<div class="price-value">' + (s.priceFrom ? U.escapeHtml(U.formatToman(s.priceFrom)) : 'استعلامی') + '</div>' +
              '<div class="price-meta">' +
                (s.duration ? '<span>مدت تقریبی اجرا: ' + U.escapeHtml(s.duration) + '</span>' : '') +
                '<span>قیمت نهایی پس از بررسی نیازمندی‌ها اعلام می‌شود.</span>' +
              '</div>' +
              '<a class="btn btn-primary btn-block" href="/order?service=' + encodeURIComponent(s.title) + '" data-track-cta="service_order">ثبت سفارش این خدمت</a>' +
              '<a class="btn btn-outline btn-block" style="margin-top:8px" href="/contact">پرسش و مشاوره</a>' +
            '</div>' +
            '<div class="aside-card"><h3>سایر خدمات</h3><ul>' + others.map(function (o) {
              return '<li><a href="/services/' + encodeURIComponent(o.slug) + '">' + U.escapeHtml(o.title) + '</a></li>';
            }).join('') + '</ul></div>' +
          '</aside>' +
        '</div>';

      document.title = s.title + ' | ' + ((settings.site && settings.site.name) || 'خدمات');
      if (AJ.tracker) AJ.tracker.serviceView(s.slug);
    }).catch(function (err) {
      root.innerHTML = '<div class="empty" style="padding:80px 20px">' + U.icon('briefcase', 42) +
        '<strong>' + (err && err.status === 404 ? 'خدمت مورد نظر پیدا نشد' : 'دریافت خدمت ناموفق بود') + '</strong>' +
        '<span style="display:block;margin-bottom:18px">ممکن است آدرس تغییر کرده باشد یا خدمت حذف شده باشد.</span>' +
        '<a class="btn btn-primary" href="/services">بازگشت به خدمات</a></div>';
    });
  };
})(window, document);
