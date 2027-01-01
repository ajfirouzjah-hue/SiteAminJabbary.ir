/* صفحه فهرست محصولات */
(function (window, document) {
  'use strict';
  var AJ = window.AJ;
  var C = AJ.cards;

  AJ.pages.products = function () {
    var grid = document.getElementById('productsGrid');
    if (!grid) return;
    AJ.api.public.products().then(function (list) {
      grid.innerHTML = list.length
        ? list.map(C.productCard).join('')
        : C.empty('هنوز محصولی منتشر نشده است', 'به‌زودی محصولات جدید اضافه می‌شوند.');
    }).catch(function (err) {
      grid.innerHTML = C.empty('دریافت محصولات ناموفق بود', 'لطفاً صفحه را دوباره بارگذاری کنید.');
      AJ.common.showLoadError(err);
    });
  };
})(window, document);
