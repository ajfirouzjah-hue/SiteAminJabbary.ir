/* صفحه خدمات — کارت خدمات از API و روند اجرا از تنظیمات */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  AJ.pages.services = function (settings) {
    var grid = document.getElementById('servicesGrid');
    var processHost = document.getElementById('processGrid');

    if (processHost) {
      var steps = settings.process || [];
      processHost.innerHTML = steps.map(function (p) {
        return '<article class="process-step"><span class="step-num" aria-hidden="true">' + U.escapeHtml(p.step || '') + '</span>' +
          '<h3>' + U.escapeHtml(p.title || '') + '</h3><p>' + U.escapeHtml(p.desc || '') + '</p></article>';
      }).join('');
    }

    if (!grid) return;
    AJ.api.public.services().then(function (list) {
      grid.innerHTML = list.length
        ? list.map(C.serviceCard).join('')
        : C.empty('هنوز خدمتی منتشر نشده است', 'به‌زودی خدمات جدید اضافه می‌شوند.');
    }).catch(function (err) {
      grid.innerHTML = C.empty('دریافت خدمات ناموفق بود', 'لطفاً صفحه را دوباره بارگذاری کنید.');
      AJ.common.showLoadError(err);
    });
  };
})(window, document);
