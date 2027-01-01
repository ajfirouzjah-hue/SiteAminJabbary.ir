/* صفحه درباره من — متن، آمار، ارزش‌ها، مهارت‌ها، نرم‌افزارها و روند کار از تنظیمات */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;

  AJ.pages.about = function (settings) {
    var about = settings.about || {};

    var title = document.getElementById('aboutTitle');
    if (title && about.title) title.textContent = about.title;
    var lead = document.getElementById('aboutLead');
    if (lead && about.lead) lead.textContent = about.lead;

    var paragraphs = document.getElementById('aboutParagraphs');
    if (paragraphs) {
      var list = Array.isArray(about.paragraphs) ? about.paragraphs : [];
      paragraphs.innerHTML = list.length
        ? list.map(function (p) { return '<p>' + U.escapeHtml(p) + '</p>'; }).join('')
        : '<p>توضیحی ثبت نشده است.</p>';
    }

    var stats = document.getElementById('aboutStats');
    if (stats) {
      stats.innerHTML = (about.stats || []).map(function (s) {
        return '<div class="about-stat"><strong>' + U.escapeHtml(s.value) + '</strong><span>' + U.escapeHtml(s.label) + '</span></div>';
      }).join('');
    }

    var values = document.getElementById('valuesGrid');
    if (values) {
      var icons = ['sparkles', 'users', 'shield'];
      values.innerHTML = (about.values || []).map(function (v, i) {
        return '<article class="value-card"><div class="value-icon" aria-hidden="true">' + U.icon(icons[i % icons.length], 22) + '</div>' +
          '<h3>' + U.escapeHtml(v.title) + '</h3><p>' + U.escapeHtml(v.desc) + '</p></article>';
      }).join('');
    }

    var skills = document.getElementById('skillsList');
    if (skills) {
      skills.innerHTML = (settings.skills || []).map(function (s) {
        var level = Math.max(0, Math.min(100, Number(s.level) || 0));
        return '<div class="skill-item">' +
          '<div class="skill-top"><span>' + U.escapeHtml(s.name) + '</span><span>' + U.toFa(level) + '٪</span></div>' +
          '<div class="skill-bar" role="progressbar" aria-label="' + U.escapeHtml(s.name) + '" aria-valuenow="' + level + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + level + '%"></i></div>' +
        '</div>';
      }).join('');
    }

    var software = document.getElementById('softwareCloud');
    if (software) {
      software.innerHTML = (settings.software || []).map(function (name) {
        return '<span class="software-chip">' + U.escapeHtml(name) + '</span>';
      }).join('');
    }

    var process = document.getElementById('processGrid');
    if (process) {
      process.innerHTML = (settings.process || []).map(function (p) {
        return '<article class="process-step"><span class="step-num" aria-hidden="true">' + U.escapeHtml(p.step || '') + '</span>' +
          '<h3>' + U.escapeHtml(p.title || '') + '</h3><p>' + U.escapeHtml(p.desc || '') + '</p></article>';
      }).join('');
    }
  };
})(window, document);
