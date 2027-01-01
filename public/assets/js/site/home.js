/* صفحه اصلی — هیرو، نمونه‌کارهای شاخص، خدمات و آخرین مقالات */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;
  var C = AJ.cards;

  function renderHero(settings) {
    var host = document.getElementById('heroGrid');
    if (!host) return;
    var site = settings.site || {};
    var hero = settings.hero || {};
    var contacts = Array.isArray(site.contacts) ? site.contacts : [];
    var tags = String(site.role || '').split('،').map(function (s) { return s.trim(); }).filter(Boolean);
    var website = contacts.filter(function (c) { return c.icon === 'globe'; })[0];
    var socials = contacts.filter(function (c) { return c.icon === 'send' || c.icon === 'instagram'; });
    var stats = Array.isArray(hero.stats) ? hero.stats : [];

    var metaRows = '';
    if (site.location) metaRows += '<div class="profile-meta-row"><span>موقعیت</span><strong>' + U.escapeHtml(site.location) + '</strong></div>';
    if (website) metaRows += '<div class="profile-meta-row"><span>وب‌سایت</span><strong><a href="' + U.escapeHtml(website.href) + '" target="_blank" rel="noopener noreferrer">' + U.escapeHtml(website.value) + '</a></strong></div>';
    socials.forEach(function (c) {
      metaRows += '<div class="profile-meta-row"><span>' + U.escapeHtml(c.label) + '</span><strong><a href="' + U.escapeHtml(c.href) + '" target="_blank" rel="noopener noreferrer">' + U.escapeHtml(c.value) + '</a></strong></div>';
    });

    host.innerHTML =
      '<div>' +
        '<div class="status-pill"><span class="pulse-dot" aria-hidden="true"></span>' + U.escapeHtml(site.availability || 'آماده پذیرش پروژه') + '</div>' +
        '<h1 class="hero-title">' + U.escapeHtml(hero.titleBefore || '') + ' <span class="gradient-text">' + U.escapeHtml(hero.highlight || '') + '</span> ' + U.escapeHtml(hero.titleAfter || '') + '</h1>' +
        '<p class="hero-desc">' + U.escapeHtml(hero.description || site.tagline || '') + '</p>' +
        '<div class="hero-ctas">' +
          '<a href="' + U.escapeHtml((hero.primaryCta && hero.primaryCta.href) || '/portfolio') + '" class="btn btn-primary btn-lg" data-track-cta="hero_primary">' + U.escapeHtml((hero.primaryCta && hero.primaryCta.label) || 'مشاهده نمونه‌کارها') + ' ' + U.icon('arrow-left', 17) + '</a>' +
          '<a href="' + U.escapeHtml((hero.secondaryCta && hero.secondaryCta.href) || '/order') + '" class="btn btn-outline btn-lg" data-track-cta="hero_secondary">' + U.escapeHtml((hero.secondaryCta && hero.secondaryCta.label) || 'ثبت سفارش پروژه') + '</a>' +
        '</div>' +
        (stats.length ? '<div class="hero-stats">' + stats.map(function (s) {
          return '<div class="stat-item"><strong>' + U.escapeHtml(s.value || '') + '</strong><span>' + U.escapeHtml(s.label || '') + '</span></div>';
        }).join('') + '</div>' : '') +
      '</div>' +
      '<aside class="profile-card" aria-label="کارت معرفی">' +
        '<div class="profile-header">' +
          '<div class="profile-avatar" dir="ltr" aria-hidden="true">' + U.escapeHtml(site.initials || 'AJ') + '</div>' +
          '<div class="profile-name"><h2>' + U.escapeHtml(site.name || '') + '</h2><p lang="en" dir="ltr">' + U.escapeHtml(site.nameEn || '') + '</p></div>' +
        '</div>' +
        '<div class="profile-tags">' + tags.map(function (t) { return '<span class="tag">' + U.escapeHtml(t) + '</span>'; }).join('') + '</div>' +
        '<div class="profile-meta-list">' + metaRows + '</div>' +
      '</aside>';
  }

  function loadFeatured(settings) {
    var host = document.getElementById('featuredProjects');
    if (!host) return;
    AJ.api.public.projects().then(function (list) {
      var featured = list.filter(function (p) { return p.featured; });
      if (featured.length < 3) featured = list;
      featured = featured.slice(0, 6);
      host.innerHTML = featured.length
        ? featured.map(function (p) { return C.projectCard(p, settings.categories || []); }).join('')
        : C.empty('هنوز نمونه‌کاری منتشر نشده است', 'به‌زودی پروژه‌های جدید اضافه می‌شوند.');
    }).catch(function (err) {
      host.innerHTML = C.empty('دریافت نمونه‌کارها ناموفق بود', 'لطفاً صفحه را دوباره بارگذاری کنید.');
      AJ.common.showLoadError(err);
    });
  }

  function loadServices() {
    var host = document.getElementById('homeServices');
    if (!host) return;
    AJ.api.public.services().then(function (list) {
      host.innerHTML = list.length
        ? list.slice(0, 6).map(C.serviceCard).join('')
        : C.empty('هنوز خدمتی ثبت نشده است', '');
    }).catch(function () {
      host.innerHTML = C.empty('دریافت خدمات ناموفق بود', '');
    });
  }

  function loadProducts() {
    var host = document.getElementById('homeProducts');
    if (!host) return;
    AJ.api.public.products().then(function (list) {
      var items = list.filter(function (p) { return p.featured; });
      if (items.length < 2) items = list;
      items = items.slice(0, 3);
      host.innerHTML = items.length
        ? items.map(C.productCard).join('')
        : C.empty('هنوز محصولی منتشر نشده است', 'به‌زودی محصولات جدید اضافه می‌شوند.');
    }).catch(function () {
      host.innerHTML = C.empty('دریافت محصولات ناموفق بود', '');
    });
  }

  function loadArticles(settings) {
    var host = document.getElementById('homeArticles');
    if (!host) return;
    AJ.api.public.articles({ limit: 3 }).then(function (data) {
      var items = data.items || [];
      host.innerHTML = items.length
        ? items.map(function (a) { return C.articleCard(a, settings.articleCategories || []); }).join('')
        : C.empty('هنوز مقاله‌ای منتشر نشده است', 'به‌زودی مطالب تازه‌ای درباره طراحی منتشر می‌شود.');
    }).catch(function () {
      host.innerHTML = C.empty('دریافت مقالات ناموفق بود', '');
    });
  }

  AJ.pages.home = function (settings) {
    renderHero(settings);
    loadFeatured(settings);
    loadServices();
    loadProducts();
    loadArticles(settings);
  };
})(window, document);
