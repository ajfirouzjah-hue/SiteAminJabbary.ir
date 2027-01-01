/* ==========================================================================
   رهگیری رفتار مخاطب — بازدید صفحات، بخش‌ها، ماندگاری، پروژه‌ها و مقالات
   رویدادها دسته‌بندی و هر چند ثانیه به /api/public/track ارسال می‌شوند.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var AJ = (window.AJ = window.AJ || {});
  var U = AJ.utils;
  var VISITOR_KEY = 'aj_visitor_id';
  var SESSION_KEY = 'aj_session_id';
  var queue = [];
  var started = false;
  var seenSections = {};
  var sectionEnter = {};
  var dwellSent = {};
  var page = 'home';

  function getVisitorId() {
    var id = U.storage.get(VISITOR_KEY, '');
    if (!id) { id = U.uid('v'); U.storage.set(VISITOR_KEY, id); }
    return id;
  }
  function getSessionId() {
    var id = U.storage.session.get(SESSION_KEY, '');
    if (!id) { id = U.uid('s'); U.storage.session.set(SESSION_KEY, id); }
    return id;
  }

  function push(type, data) {
    data = data || {};
    queue.push({
      type: type,
      page: page,
      section: data.section || '',
      projectId: data.projectId || '',
      category: data.category || '',
      target: data.target || '',
      meta: data.meta || {},
      ts: new Date().toISOString()
    });
    if (queue.length >= 12) flush();
  }

  function flush(useBeacon) {
    if (!queue.length || !AJ.api) return;
    var batch = queue.splice(0, queue.length);
    var payload = { visitorId: getVisitorId(), sessionId: getSessionId(), events: batch };
    if (useBeacon && navigator.sendBeacon) {
      try {
        var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        if (navigator.sendBeacon('/api/public/track', blob)) return;
      } catch (e) { /* ادامه با fetch */ }
    }
    AJ.api.public.track(payload).catch(function () { /* رهگیری نباید تجربه کاربر را مختل کند */ });
  }

  function setupSections() {
    var sections = U.$$('main section[id]');
    if (!sections.length || !('IntersectionObserver' in window)) return;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var id = entry.target.id;
        var now = Date.now();
        if (entry.isIntersecting) {
          if (!seenSections[id]) { seenSections[id] = true; push('section_view', { section: id }); }
          sectionEnter[id] = sectionEnter[id] || now;
        } else if (sectionEnter[id] && !dwellSent[id]) {
          var ms = now - sectionEnter[id];
          if (ms >= 1500) { dwellSent[id] = true; push('section_dwell', { section: id, meta: { ms: ms } }); }
          sectionEnter[id] = 0;
        }
      });
    }, { threshold: 0.35 });
    sections.forEach(function (sec) { observer.observe(sec); });
    window.addEventListener('pagehide', function () {
      Object.keys(sectionEnter).forEach(function (id) {
        if (sectionEnter[id] && !dwellSent[id]) {
          dwellSent[id] = true;
          push('section_dwell', { section: id, meta: { ms: Date.now() - sectionEnter[id] } });
        }
      });
      flush(true);
    });
  }

  function setupCtas() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-track-cta]') : null;
      if (!el) return;
      push('cta_click', { target: el.getAttribute('data-track-cta') || 'cta' });
    });
  }

  var tracker = {
    init: function (pageName) {
      if (started) return;
      started = true;
      page = pageName || document.body.getAttribute('data-page') || 'home';
      getVisitorId();
      getSessionId();
      push('page_view', { meta: { ref: document.referrer ? 'external' : 'direct' } });
      setupSections();
      setupCtas();
      window.setInterval(function () { flush(); }, 5000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') flush(true);
      });
    },
    track: push,
    flush: flush,
    visitorId: getVisitorId,
    sessionId: getSessionId,
    projectView: function (slug, category) { push('project_view', { projectId: slug, category: category || '' }); flush(); },
    filter: function (category) { push('project_filter', { category: category || 'all' }); },
    articleView: function (slug) { push('article_view', { projectId: slug, target: 'article' }); flush(); },
    productView: function (slug) { push('project_view', { projectId: slug, category: 'product' }); flush(); },
    serviceView: function (slug) { push('service_view', { projectId: slug, target: 'service' }); flush(); },
    contactSubmit: function (subject) { push('contact_submit', { target: subject || 'contact_form' }); flush(); },
    orderSubmit: function (service) { push('order_submit', { category: service || '', target: 'order_form' }); flush(); },
    memberSignup: function (interest) { push('member_signup', { category: interest || 'all', target: 'newsletter' }); flush(); }
  };

  AJ.tracker = tracker;
})(window, document);
