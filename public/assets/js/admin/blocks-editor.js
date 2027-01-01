/* ==========================================================================
   ویرایشگر بلوکی محتوا — مشترک برای مقاله، محصول و صفحات سفارشی
   ساختار: آرایه‌ای از بلوک‌ها؛ هر بلوک کارت مستقل با فیلدهای مخصوص خود دارد.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var AJ = (window.AJ = window.AJ || {});
  var U = AJ.utils;
  var esc = U.escapeHtml;

  var TYPES = [
    { type: 'heading', label: 'تیتر' },
    { type: 'paragraph', label: 'پاراگراف' },
    { type: 'list', label: 'لیست' },
    { type: 'image', label: 'تصویر' },
    { type: 'table', label: 'جدول' },
    { type: 'link', label: 'لینک' },
    { type: 'video', label: 'ویدئو' },
    { type: 'audio', label: 'صدا / موسیقی' },
    { type: 'quote', label: 'نقل‌قول' },
    { type: 'code', label: 'کد' },
    { type: 'divider', label: 'خط جداکننده' },
    { type: 'cta', label: 'کادر دعوت به اقدام' },
    { type: 'file', label: 'فایل قابل دانلود' }
  ];

  function labelOf(type) {
    var f = TYPES.filter(function (t) { return t.type === type; })[0];
    return f ? f.label : type;
  }

  function defaults(type) {
    switch (type) {
      case 'heading': return { type: 'heading', level: 2, text: '' };
      case 'paragraph': return { type: 'paragraph', text: '' };
      case 'list': return { type: 'list', ordered: false, items: [''] };
      case 'image': return { type: 'image', src: '', alt: '', caption: '' };
      case 'table': return { type: 'table', caption: '', headers: ['ستون ۱', 'ستون ۲'], rows: [['', '']] };
      case 'link': return { type: 'link', label: '', href: 'https://', description: '', style: 'card' };
      case 'video': return { type: 'video', src: 'https://', poster: '', caption: '' };
      case 'audio': return { type: 'audio', src: 'https://', title: '', caption: '' };
      case 'quote': return { type: 'quote', text: '', cite: '' };
      case 'code': return { type: 'code', language: '', code: '' };
      case 'divider': return { type: 'divider' };
      case 'cta': return { type: 'cta', title: '', text: '', buttonLabel: 'ثبت سفارش', buttonHref: '/order' };
      case 'file': return { type: 'file', href: 'https://', label: '', description: '' };
      default: return { type: 'paragraph', text: '' };
    }
  }

  function input(field, value, placeholder, opts) {
    opts = opts || {};
    return '<input class="input" type="' + (opts.type || 'text') + '" data-field="' + field + '" value="' + esc(value == null ? '' : value) + '" placeholder="' + esc(placeholder || '') + '"' + (opts.ltr ? ' dir="ltr"' : '') + ' aria-label="' + esc(placeholder || field) + '" />';
  }
  function textarea(field, value, placeholder, rows, ltr) {
    return '<textarea class="textarea" data-field="' + field + '" rows="' + (rows || 3) + '" placeholder="' + esc(placeholder || '') + '"' + (ltr ? ' dir="ltr"' : '') + ' aria-label="' + esc(placeholder || field) + '">' + esc(value == null ? '' : value) + '</textarea>';
  }
  function select(field, value, options) {
    return '<select class="select" data-field="' + field + '" aria-label="' + esc(field) + '">' + options.map(function (o) {
      return '<option value="' + esc(o.id) + '"' + (String(o.id) === String(value) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('') + '</select>';
  }

  function fieldsHtml(b) {
    switch (b.type) {
      case 'heading':
        return '<div class="blk-grid-2"><div class="field"><label>سطح تیتر</label>' + select('level', b.level || 2, [{ id: 2, label: 'H2 — تیتر اصلی بخش' }, { id: 3, label: 'H3 — زیرتیتر' }, { id: 4, label: 'H4 — تیتر کوچک' }]) + '</div>' +
          '<div class="field"><label>متن تیتر</label>' + input('text', b.text, 'متن تیتر را بنویسید') + '</div></div>';
      case 'paragraph':
        return '<div class="field"><label>متن پاراگراف</label>' + textarea('text', b.text, 'متن خود را بنویسید؛ **بولد**، *ایتالیک*، `کد` و [لینک](https://example.com) پشتیبانی می‌شود.', 3) + '</div>';
      case 'list':
        return '<label class="check" style="margin-bottom:8px"><input type="checkbox" data-field="ordered"' + (b.ordered ? ' checked' : '') + ' /><span>لیست شماره‌دار</span></label>' +
          '<div class="field"><label>موارد لیست (هر خط یک مورد)</label>' + textarea('items', (b.items || []).join('\n'), 'مورد اول\nمورد دوم', 4) + '</div>';
      case 'image':
        return '<div class="blk-grid-2"><div class="field"><label>آدرس تصویر</label>' + input('src', b.src, 'https://… یا /assets/img/…', { ltr: true }) + '</div>' +
          '<div class="field"><label>متن جایگزین (alt)</label>' + input('alt', b.alt, 'توضیح کوتاه تصویر') + '</div>' +
          '<div class="field blk-full"><label>توضیح زیر تصویر (اختیاری)</label>' + input('caption', b.caption, 'کپشن تصویر') + '</div></div>';
      case 'table':
        return '<div class="blk-grid-2"><div class="field"><label>عنوان جدول (اختیاری)</label>' + input('caption', b.caption, 'مثلاً: مقایسه پلن‌ها') + '</div>' +
          '<div class="field"><label>سرستون‌ها (با کاما جدا کنید)</label>' + input('headers', (b.headers || []).join(', '), 'عنصر, توضیح, قیمت') + '</div></div>' +
          '<div class="field" style="margin-top:8px"><label>سطرهای جدول (هر خط یک سطر؛ سلول‌ها با | جدا شوند)</label>' +
          textarea('rows', (b.rows || []).map(function (r) { return r.join(' | '); }).join('\n'), 'متن اصلی | ۱۶ پیکسل | ۱٫۸', 4, true) + '</div>';
      case 'link':
        return '<div class="blk-grid-2"><div class="field"><label>عنوان لینک</label>' + input('label', b.label, 'مشاهده نمونه‌کارها') + '</div>' +
          '<div class="field"><label>آدرس لینک</label>' + input('href', b.href, 'https://… یا /portfolio', { ltr: true }) + '</div>' +
          '<div class="field"><label>توضیح (برای حالت کارت)</label>' + input('description', b.description, 'توضیح کوتاه لینک') + '</div>' +
          '<div class="field"><label>نمایش</label>' + select('style', b.style || 'card', [{ id: 'card', label: 'کارت لینک' }, { id: 'button', label: 'دکمه' }]) + '</div></div>';
      case 'video':
        return '<div class="blk-grid-2"><div class="field"><label>آدرس فایل ویدئو (mp4 / webm)</label>' + input('src', b.src, 'https://…/video.mp4', { ltr: true }) + '</div>' +
          '<div class="field"><label>تصویر پوستر (اختیاری)</label>' + input('poster', b.poster, 'https://…/poster.jpg', { ltr: true }) + '</div>' +
          '<div class="field blk-full"><label>توضیح ویدئو (اختیاری)</label>' + input('caption', b.caption, 'کپشن ویدئو') + '</div></div>';
      case 'audio':
        return '<div class="blk-grid-2"><div class="field"><label>آدرس فایل صوتی (mp3 / ogg / wav)</label>' + input('src', b.src, 'https://…/music.mp3', { ltr: true }) + '</div>' +
          '<div class="field"><label>عنوان صوتی</label>' + input('title', b.title, 'مثلاً: پادکست شماره ۱') + '</div>' +
          '<div class="field blk-full"><label>توضیح (اختیاری)</label>' + input('caption', b.caption, 'کپشن صدا') + '</div></div>';
      case 'quote':
        return '<div class="field"><label>متن نقل‌قول</label>' + textarea('text', b.text, 'متن نقل‌قول', 2) + '</div>' +
          '<div class="field" style="margin-top:8px"><label>منبع (اختیاری)</label>' + input('cite', b.cite, 'نام گوینده یا منبع') + '</div>';
      case 'code':
        return '<div class="blk-grid-2"><div class="field"><label>زبان کد (اختیاری)</label>' + input('language', b.language, 'js / css / html', { ltr: true }) + '</div></div>' +
          '<div class="field" style="margin-top:8px"><label>کد</label>' + textarea('code', b.code, 'کد خود را اینجا بنویسید', 4, true) + '</div>';
      case 'divider':
        return '<p class="hint" style="margin:0;color:var(--text-soft);font-size:var(--fs-xs)">این بلوک یک خط جداکننده بین بخش‌ها نمایش می‌دهد.</p>';
      case 'cta':
        return '<div class="blk-grid-2"><div class="field"><label>عنوان</label>' + input('title', b.title, 'پروژه‌ای در ذهن دارید؟') + '</div>' +
          '<div class="field"><label>متن</label>' + input('text', b.text, 'توضیح کوتاه') + '</div>' +
          '<div class="field"><label>متن دکمه</label>' + input('buttonLabel', b.buttonLabel, 'ثبت سفارش') + '</div>' +
          '<div class="field"><label>لینک دکمه</label>' + input('buttonHref', b.buttonHref, '/order', { ltr: true }) + '</div></div>';
      case 'file':
        return '<div class="blk-grid-2"><div class="field"><label>آدرس فایل</label>' + input('href', b.href, 'https://…/file.pdf', { ltr: true }) + '</div>' +
          '<div class="field"><label>عنوان فایل</label>' + input('label', b.label, 'مثلاً: بروشور خدمات') + '</div>' +
          '<div class="field blk-full"><label>توضیح (اختیاری)</label>' + input('description', b.description, 'حجم یا توضیح کوتاه') + '</div></div>';
      default:
        return '';
    }
  }

  function readCard(card, type) {
    function val(field) {
      var el = card.querySelector('[data-field="' + field + '"]');
      return el ? el.value : '';
    }
    if (type === 'heading') return { type: 'heading', level: Number(val('level')) || 2, text: val('text').trim() };
    if (type === 'paragraph') return { type: 'paragraph', text: val('text').trim() };
    if (type === 'list') {
      var cb = card.querySelector('[data-field="ordered"]');
      return { type: 'list', ordered: !!(cb && cb.checked), items: val('items').split('\n').map(function (s) { return s.trim(); }).filter(Boolean) };
    }
    if (type === 'image') return { type: 'image', src: val('src').trim(), alt: val('alt').trim(), caption: val('caption').trim() };
    if (type === 'table') {
      return {
        type: 'table', caption: val('caption').trim(),
        headers: val('headers').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
        rows: val('rows').split('\n').map(function (line) { return line.split('|').map(function (c) { return c.trim(); }); }).filter(function (r) { return r.some(Boolean); })
      };
    }
    if (type === 'link') return { type: 'link', label: val('label').trim(), href: val('href').trim(), description: val('description').trim(), style: val('style') || 'card' };
    if (type === 'video') return { type: 'video', src: val('src').trim(), poster: val('poster').trim(), caption: val('caption').trim() };
    if (type === 'audio') return { type: 'audio', src: val('src').trim(), title: val('title').trim(), caption: val('caption').trim() };
    if (type === 'quote') return { type: 'quote', text: val('text').trim(), cite: val('cite').trim() };
    if (type === 'code') return { type: 'code', language: val('language').trim(), code: val('code') };
    if (type === 'divider') return { type: 'divider' };
    if (type === 'cta') return { type: 'cta', title: val('title').trim(), text: val('text').trim(), buttonLabel: val('buttonLabel').trim(), buttonHref: val('buttonHref').trim() };
    if (type === 'file') return { type: 'file', href: val('href').trim(), label: val('label').trim(), description: val('description').trim() };
    return { type: type };
  }

  function create(container, initialBlocks, opts) {
    opts = opts || {};
    var blocks = (Array.isArray(initialBlocks) ? initialBlocks : []).map(function (b) { return Object.assign({}, b); });

    function sync() {
      U.$$('.blk-item', container).forEach(function (card) {
        var idx = Number(card.getAttribute('data-idx'));
        if (!blocks[idx]) return;
        blocks[idx] = readCard(card, blocks[idx].type);
      });
    }

    function changed() {
      if (typeof opts.onChange === 'function') opts.onChange();
    }

    function render() {
      var html = '';
      if (!blocks.length) {
        html += '<div class="blk-empty">هنوز بلوکی اضافه نشده است. از منوی زیر نوع محتوا را انتخاب و «افزودن بلوک» را بزنید.</div>';
      }
      blocks.forEach(function (b, i) {
        html += '<div class="blk-item" data-idx="' + i + '" data-type="' + esc(b.type) + '">' +
          '<div class="blk-item-head"><span class="blk-type">' + esc(labelOf(b.type)) + ' <span class="blk-num">#' + U.toFa(i + 1) + '</span></span>' +
          '<div class="blk-item-tools">' +
            '<button type="button" class="icon-btn" data-blk-act="up" aria-label="انتقال به بالا" title="بالا"' + (i === 0 ? ' disabled' : '') + '>' + U.icon('arrow-up', 14) + '</button>' +
            '<button type="button" class="icon-btn" data-blk-act="down" aria-label="انتقال به پایین" title="پایین"' + (i === blocks.length - 1 ? ' disabled' : '') + '>' + U.icon('chevron-down', 14) + '</button>' +
            '<button type="button" class="icon-btn" data-blk-act="dup" aria-label="کپی بلوک" title="کپی">' + U.icon('copy', 14) + '</button>' +
            '<button type="button" class="icon-btn is-danger" data-blk-act="del" aria-label="حذف بلوک" title="حذف">' + U.icon('trash', 14) + '</button>' +
          '</div></div>' +
          '<div class="blk-item-body">' + fieldsHtml(b) + '</div>' +
        '</div>';
      });
      html += '<div class="blk-add">' +
        '<label class="sr-only" for="blkAddType">نوع بلوک جدید</label>' +
        '<select class="select" id="blkAddType">' + TYPES.map(function (t) { return '<option value="' + t.type + '">' + esc(t.label) + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="btn btn-outline btn-sm" data-blk-add>' + U.icon('plus', 14) + ' افزودن بلوک</button>' +
      '</div>';
      container.innerHTML = html;
    }

    container.addEventListener('input', function (e) {
      if (e.target.closest('.blk-item')) { sync(); changed(); }
    });
    container.addEventListener('change', function (e) {
      if (e.target.closest('.blk-item')) { sync(); changed(); }
    });
    container.addEventListener('click', function (e) {
      if (e.target.closest('[data-blk-add]')) {
        sync();
        var sel = container.querySelector('#blkAddType');
        blocks.push(defaults(sel ? sel.value : 'paragraph'));
        render();
        changed();
        var items = U.$$('.blk-item', container);
        if (items.length) {
          var last = items[items.length - 1];
          last.scrollIntoView({ block: 'nearest' });
          var firstInput = last.querySelector('input, textarea, select');
          if (firstInput) firstInput.focus();
        }
        return;
      }
      var actBtn = e.target.closest('[data-blk-act]');
      if (!actBtn) return;
      sync();
      var card = actBtn.closest('.blk-item');
      var idx = Number(card.getAttribute('data-idx'));
      var act = actBtn.getAttribute('data-blk-act');
      if (act === 'up' && idx > 0) { var t = blocks[idx - 1]; blocks[idx - 1] = blocks[idx]; blocks[idx] = t; }
      else if (act === 'down' && idx < blocks.length - 1) { var t2 = blocks[idx + 1]; blocks[idx + 1] = blocks[idx]; blocks[idx] = t2; }
      else if (act === 'dup') { blocks.splice(idx + 1, 0, JSON.parse(JSON.stringify(blocks[idx]))); }
      else if (act === 'del') { blocks.splice(idx, 1); }
      else return;
      render();
      changed();
    });

    render();

    return {
      getBlocks: function () { sync(); return blocks.map(function (b) { return JSON.parse(JSON.stringify(b)); }); },
      count: function () { return blocks.length; }
    };
  }

  AJ.blockEditor = { create: create, TYPES: TYPES, labelOf: labelOf };
})(window, document);
