/* ==========================================================================
   کارت‌های مشترک سایت — نمونه‌کار، مقاله و خدمت (برای خانه و صفحات فهرست)
   ========================================================================== */
(function (window) {
  'use strict';

  var AJ = (window.AJ = window.AJ || {});
  var U = AJ.utils;

  function labelOf(list, id, fallback) {
    var found = (list || []).filter(function (x) { return x.id === id; })[0];
    return found ? found.label : (fallback || id || '');
  }

  function projectCard(p, categories) {
    var catLabel = labelOf(categories, p.category, 'نمونه‌کار');
    var media = p.image
      ? '<img src="' + U.escapeHtml(p.image) + '" alt="' + U.escapeHtml(p.title) + '" loading="lazy" decoding="async" />'
      : U.icon(p.icon || 'layout', 56);
    var tools = Array.isArray(p.tools) ? p.tools.slice(0, 3).join(' • ') : '';
    return '<a class="project-card" href="/portfolio/' + encodeURIComponent(p.slug) + '" data-project="' + U.escapeHtml(p.slug) + '" data-category="' + U.escapeHtml(p.category) + '" aria-label="مشاهده جزئیات ' + U.escapeHtml(p.title) + '">' +
      '<span class="project-thumb" style="background:' + U.escapeHtml(p.accent || 'var(--surface-3)') + '">' +
        media +
        '<span class="project-cat-badge">' + U.escapeHtml(catLabel) + '</span>' +
        (p.year ? '<span class="project-year">' + U.escapeHtml(p.year) + '</span>' : '') +
      '</span>' +
      '<span class="project-body">' +
        '<h3>' + U.escapeHtml(p.title) + '</h3>' +
        '<p>' + U.escapeHtml(p.summary || '') + '</p>' +
        '<span class="project-footer">' +
          '<span class="project-tools">' + U.escapeHtml(tools) + '</span>' +
          '<span class="project-more">جزئیات ' + U.icon('arrow-left', 14) + '</span>' +
        '</span>' +
      '</span>' +
    '</a>';
  }

  function articleCard(a, articleCategories) {
    var catLabel = labelOf(articleCategories, a.category, 'مقاله');
    var cover = a.cover
      ? '<img src="' + U.escapeHtml(a.cover) + '" alt="' + U.escapeHtml(a.title) + '" loading="lazy" decoding="async" />'
      : U.icon('file', 44);
    return '<a class="article-card" href="/articles/' + encodeURIComponent(a.slug) + '" data-article="' + U.escapeHtml(a.slug) + '">' +
      '<span class="article-cover">' + cover + '<span class="article-cat">' + U.escapeHtml(catLabel) + '</span></span>' +
      '<span class="article-body">' +
        '<h3>' + U.escapeHtml(a.title) + '</h3>' +
        '<p>' + U.escapeHtml(a.excerpt || '') + '</p>' +
        '<span class="article-meta">' +
          '<span>' + U.icon('calendar', 13) + U.escapeHtml(U.formatDate(a.publishedAt || a.createdAt)) + '</span>' +
          '<span>' + U.icon('clock', 13) + U.toFa(a.readingMinutes || 1) + ' دقیقه مطالعه</span>' +
        '</span>' +
        '<span class="article-more">ادامه مطلب ' + U.icon('arrow-left', 14) + '</span>' +
      '</span>' +
    '</a>';
  }

  function serviceCard(s) {
    return '<article class="service-card">' +
      '<div class="service-icon" aria-hidden="true">' + U.icon(s.icon || 'layout', 22) + '</div>' +
      '<h3>' + U.escapeHtml(s.title) + '</h3>' +
      '<p class="service-summary">' + U.escapeHtml(s.summary || '') + '</p>' +
      ((s.priceFrom || s.duration) ? '<div class="service-price">' +
        (s.priceFrom ? '<span>شروع از <strong>' + U.escapeHtml(U.formatToman(s.priceFrom)) + '</strong></span>' : '') +
        (s.duration ? '<span>مدت: ' + U.escapeHtml(s.duration) + '</span>' : '') +
      '</div>' : '') +
      '<a class="service-link" href="/services/' + encodeURIComponent(s.slug) + '">جزئیات خدمت ' + U.icon('arrow-left', 14) + '</a>' +
    '</article>';
  }

  function productCategoryLabel(id) {
    var map = { software: 'نرم‌افزار', template: 'قالب و پکیج', service: 'بسته خدماتی', course: 'دوره آموزشی', other: 'محصول' };
    return map[id] || 'محصول';
  }

  function productPrice(p) {
    if (Number(p.price) > 0) return U.formatToman(p.price);
    return p.priceLabel || 'استعلامی';
  }

  function productCard(p) {
    var media = p.cover
      ? '<img src="' + U.escapeHtml(p.cover) + '" alt="' + U.escapeHtml(p.title) + '" loading="lazy" decoding="async" />'
      : U.icon(p.icon || 'cube', 52);
    return '<a class="product-card" href="/products/' + encodeURIComponent(p.slug) + '" data-product="' + U.escapeHtml(p.slug) + '">' +
      '<span class="product-thumb">' + media +
        '<span class="project-cat-badge">' + U.escapeHtml(productCategoryLabel(p.category)) + '</span>' +
      '</span>' +
      '<span class="product-body">' +
        '<h3>' + U.escapeHtml(p.title) + '</h3>' +
        '<p>' + U.escapeHtml(p.subtitle || '') + '</p>' +
        '<span class="product-foot">' +
          '<span class="product-price">' + U.escapeHtml(productPrice(p)) + '</span>' +
          '<span class="project-more">مشاهده محصول ' + U.icon('arrow-left', 14) + '</span>' +
        '</span>' +
      '</span>' +
    '</a>';
  }

  function empty(title, text) {
    return '<div class="empty" style="grid-column:1/-1">' + U.icon('inbox', 42) + '<strong>' + U.escapeHtml(title) + '</strong><span>' + U.escapeHtml(text || '') + '</span></div>';
  }

  function loading(text) {
    return '<div class="loading-block"><span class="spinner" aria-hidden="true"></span>' + U.escapeHtml(text || 'در حال بارگذاری…') + '</div>';
  }

  AJ.cards = { projectCard: projectCard, articleCard: articleCard, serviceCard: serviceCard, productCard: productCard, productPrice: productPrice, productCategoryLabel: productCategoryLabel, empty: empty, loading: loading, labelOf: labelOf };
})(window);
