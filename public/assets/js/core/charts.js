/* ==========================================================================
   نمودارهای سبک و بدون وابستگی (SVG + CSS) با برچسب دسترس‌پذیری
   ========================================================================== */
(function (window) {
  'use strict';

  var AJ = (window.AJ = window.AJ || {});
  var U = AJ.utils;

  var PALETTE = ['#10b981', '#38bdf8', '#d4af37', '#a855f7', '#f43f5e', '#f59e0b', '#6366f1', '#14b8a6'];

  /* ---------- نمودار میله‌ای عمودی (SVG) ---------- */
  function barChart(points, options) {
    options = options || {};
    var W = 560;
    var H = 230;
    var padTop = 16;
    var padBottom = 34;
    var padX = 8;
    var max = Math.max.apply(null, points.map(function (p) { return p.value; }).concat([1]));
    var niceMax = Math.ceil(max / 4) * 4 || 4;
    var innerH = H - padTop - padBottom;
    var slot = (W - padX * 2) / Math.max(points.length, 1);
    var barW = Math.min(26, Math.max(6, slot * 0.56));
    var gid = 'barGrad' + Math.random().toString(36).slice(2, 7);

    var grid = '';
    for (var g = 0; g <= 2; g++) {
      var y = padTop + innerH - (innerH * g) / 2;
      var val = Math.round((niceMax * g) / 2);
      grid += '<line class="grid-line" x1="' + padX + '" y1="' + y + '" x2="' + (W - padX) + '" y2="' + y + '" />';
      grid += '<text x="' + (W - padX) + '" y="' + (y - 4) + '" text-anchor="end">' + U.toFa(val) + '</text>';
    }

    var bars = '';
    var step = Math.ceil(points.length / 8);
    points.forEach(function (p, i) {
      var h = (p.value / niceMax) * innerH;
      var x = padX + i * slot + (slot - barW) / 2;
      var y = padTop + innerH - h;
      bars += '<g><title>' + U.escapeHtml(p.label) + ': ' + U.toFa(p.value) + '</title>' +
        '<rect class="bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(h, 0.5).toFixed(1) + '" rx="4" fill="url(#' + gid + ')" />' +
        '</g>';
      if (i % step === 0 || i === points.length - 1) {
        bars += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle">' + U.escapeHtml(p.short || p.label) + '</text>';
      }
    });

    var total = points.reduce(function (s, p) { return s + p.value; }, 0);
    var label = (options.title || 'نمودار') + ' — مجموع ' + U.toFa(total);

    return '<svg class="vchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + U.escapeHtml(label) + '" preserveAspectRatio="xMidYMid meet">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#059669" stop-opacity="0.55"/>' +
      '</linearGradient></defs>' +
      grid + bars + '</svg>';
  }

  /* ---------- نمودار میله‌ای افقی (HTML/CSS) ---------- */
  function hbars(items, options) {
    options = options || {};
    if (!items.length) {
      return '<div class="empty" style="padding:24px 8px"><span>داده‌ای برای نمایش وجود ندارد.</span></div>';
    }
    var max = Math.max.apply(null, items.map(function (i) { return i.value; }).concat([1]));
    return '<div class="hbars" role="list" aria-label="' + U.escapeHtml(options.title || 'نمودار میله‌ای') + '">' +
      items.map(function (it, idx) {
        var pct = Math.max(2, Math.round((it.value / max) * 100));
        var color = it.color || (idx % 2 === 0 ? '' : ' is-alt');
        return '<div class="hbar-row" role="listitem">' +
          '<span class="hbar-label" title="' + U.escapeHtml(it.label) + '">' + U.escapeHtml(it.label) + '</span>' +
          '<span class="hbar-value">' + U.escapeHtml(it.display || U.toFa(it.value)) + '</span>' +
          '<span class="hbar-track" aria-hidden="true"><span class="hbar-fill' + color + '" style="width:' + pct + '%' + (it.color ? ';background:' + it.color : '') + '"></span></span>' +
        '</div>';
      }).join('') + '</div>';
  }

  /* ---------- نمودار دونات (conic-gradient) ---------- */
  function donut(items, options) {
    options = options || {};
    var total = items.reduce(function (s, i) { return s + i.value; }, 0);
    if (!total) {
      return '<div class="empty" style="padding:24px 8px"><span>داده‌ای برای نمایش وجود ندارد.</span></div>';
    }
    var acc = 0;
    var stops = items.map(function (it, i) {
      var start = (acc / total) * 360;
      acc += it.value;
      var end = (acc / total) * 360;
      var color = it.color || PALETTE[i % PALETTE.length];
      return color + ' ' + start.toFixed(2) + 'deg ' + end.toFixed(2) + 'deg';
    }).join(', ');

    var legend = items.map(function (it, i) {
      var color = it.color || PALETTE[i % PALETTE.length];
      var pct = Math.round((it.value / total) * 100);
      return '<li><span class="swatch" style="background:' + color + '" aria-hidden="true"></span>' +
        '<span>' + U.escapeHtml(it.label) + '</span><strong>' + U.toFa(pct) + '٪</strong></li>';
    }).join('');

    return '<div class="donut-wrap">' +
      '<div class="donut" style="background:conic-gradient(' + stops + ')" role="img" aria-label="' + U.escapeHtml((options.title || 'توزیع') + ': ' + items.map(function (i) { return i.label + ' ' + Math.round((i.value / total) * 100) + ' درصد'; }).join('، ')) + '">' +
        '<div class="donut-center"><strong>' + U.toFa(total) + '</strong><span>' + U.escapeHtml(options.centerLabel || 'کل') + '</span></div>' +
      '</div>' +
      '<ul class="legend">' + legend + '</ul>' +
    '</div>';
  }

  /* ---------- قیف ---------- */
  function funnel(steps) {
    var max = Math.max.apply(null, steps.map(function (s) { return s.value; }).concat([1]));
    return '<div class="funnel" role="list" aria-label="قیف فروش">' +
      steps.map(function (s) {
        var pct = Math.round((s.value / max) * 100);
        return '<div class="funnel-step" role="listitem">' +
          '<span class="funnel-bar" style="width:' + pct + '%" aria-hidden="true"></span>' +
          '<span>' + U.escapeHtml(s.label) + '</span>' +
          '<strong>' + U.escapeHtml(s.display || U.toFa(s.value)) + '</strong>' +
        '</div>';
      }).join('') + '</div>';
  }

  AJ.charts = { barChart: barChart, hbars: hbars, donut: donut, funnel: funnel, PALETTE: PALETTE };
})(window);
