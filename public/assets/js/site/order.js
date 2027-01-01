/* صفحه ثبت سفارش — گزینه‌ها از تنظیمات، اعتبارسنجی، ارسال به API و کد پیگیری */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;

  function setError(field, message) {
    var err = document.getElementById(field.id + 'Error');
    if (err) err.textContent = message || '';
    field.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function fillSelect(select, options, placeholder) {
    if (!select || !Array.isArray(options)) return;
    select.innerHTML = '';
    if (placeholder) {
      var first = document.createElement('option');
      first.value = '';
      first.textContent = placeholder;
      select.appendChild(first);
    }
    options.forEach(function (opt) {
      var el = document.createElement('option');
      if (typeof opt === 'string') { el.value = opt; el.textContent = opt; }
      else { el.value = opt.id; el.textContent = opt.label; }
      select.appendChild(el);
    });
  }

  function setLoading(btn, loading, label) {
    if (!btn) return;
    if (loading) {
      btn.dataset.label = btn.textContent;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + (label || 'در حال ارسال…');
    } else {
      btn.disabled = false;
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
    }
  }

  AJ.pages.order = function (settings) {
    var form = document.getElementById('orderForm');
    if (!form) return;
    var cfg = settings.form || {};
    var site = settings.site || {};

    fillSelect(document.getElementById('orderService'), cfg.projectTypes, 'انتخاب کنید…');
    fillSelect(document.getElementById('orderBudget'), cfg.budgets, 'انتخاب کنید (اختیاری)');
    fillSelect(document.getElementById('orderTimeline'), cfg.timelines, 'انتخاب کنید (اختیاری)');

    // پیش‌انتخاب خدمت از طریق ?service=
    var pre = new URLSearchParams(window.location.search).get('service');
    var serviceSelect = document.getElementById('orderService');
    if (pre && serviceSelect) {
      Array.prototype.forEach.call(serviceSelect.options, function (opt) {
        if (opt.value === pre) serviceSelect.value = pre;
      });
    }

    // کارت‌های تماس سریع
    var contactsHost = document.getElementById('orderContacts');
    if (contactsHost) {
      var contacts = (site.contacts || []).filter(function (c) { return ['phone', 'send', 'instagram'].indexOf(c.icon) !== -1; }).slice(0, 3);
      contactsHost.innerHTML = contacts.map(function (c) {
        var external = /^https?:/.test(c.href || '');
        return '<a class="btn btn-outline btn-sm btn-block" href="' + U.escapeHtml(c.href || '#') + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + U.icon(c.icon || 'phone', 15) + ' ' + U.escapeHtml(c.label + ': ' + c.value) + '</a>';
      }).join('');
    }

    var messageField = document.getElementById('orderDescription');
    var counter = document.getElementById('orderDescriptionCount');
    if (messageField && counter) {
      messageField.addEventListener('input', function () {
        counter.textContent = U.toFa(messageField.value.length) + ' / ' + U.toFa(3000);
      });
    }

    var status = document.getElementById('orderStatus');
    var submitBtn = form.querySelector('button[type="submit"]');

    function validate() {
      var ok = true;
      var name = document.getElementById('orderName');
      var contact = document.getElementById('orderContact');
      var service = document.getElementById('orderService');
      var desc = document.getElementById('orderDescription');
      var consent = document.getElementById('orderConsent');

      if (!U.isValidName(name.value)) { setError(name, 'نام را کامل و درست وارد کنید (حداقل ۲ حرف).'); ok = false; } else setError(name, '');
      if (!U.isValidContact(contact.value)) { setError(contact, 'شماره موبایل (۰۹xxxxxxxxx)، ایمیل یا آیدی تلگرام معتبر وارد کنید.'); ok = false; } else setError(contact, '');
      if (!service.value) { setError(service, 'نوع خدمت را انتخاب کنید.'); ok = false; } else setError(service, '');
      var text = U.cleanText(desc.value, 3100);
      if (text.length < 15) { setError(desc, 'توضیحات پروژه باید حداقل ۱۵ کاراکتر باشد.'); ok = false; }
      else if (text.length > 3000) { setError(desc, 'توضیحات حداکثر ۳۰۰۰ کاراکتر باشد.'); ok = false; }
      else setError(desc, '');
      if (!consent.checked) { setError(consent, 'برای ثبت سفارش، تأیید لازم است.'); ok = false; } else setError(consent, '');
      return ok;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var hp = form.querySelector('[name="website"]');
      if (hp && hp.value) return;
      if (!validate()) {
        if (status) { status.textContent = 'لطفاً خطاهای فرم را برطرف کنید.'; status.style.color = 'var(--danger)'; }
        var firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      var payload = {
        name: U.cleanText(document.getElementById('orderName').value, 60),
        contact: U.cleanText(document.getElementById('orderContact').value, 80),
        service: document.getElementById('orderService').value,
        budget: document.getElementById('orderBudget').value || '',
        timeline: document.getElementById('orderTimeline').value || '',
        description: U.cleanText(document.getElementById('orderDescription').value, 3000),
        consent: true,
        visitorId: AJ.tracker ? AJ.tracker.visitorId() : ''
      };

      setLoading(submitBtn, true, 'در حال ثبت سفارش…');
      if (status) { status.textContent = ''; status.style.color = ''; }

      AJ.api.public.order(payload).then(function (res) {
        if (AJ.tracker) AJ.tracker.orderSubmit(payload.service);
        var codeEl = document.getElementById('orderCode');
        if (codeEl) codeEl.textContent = res.code || '—';
        form.reset();
        if (counter) counter.textContent = '۰ / ۳۰۰۰';
        document.getElementById('orderFormWrap').hidden = true;
        var success = document.getElementById('orderSuccess');
        success.hidden = false;
        var again = success.querySelector('[data-order-again]');
        if (again) {
          again.focus();
          again.onclick = function () {
            success.hidden = true;
            document.getElementById('orderFormWrap').hidden = false;
            document.getElementById('orderName').focus();
          };
        }
        U.toast('سفارش شما با کد ' + (res.code || '') + ' ثبت شد', 'success');
      }).catch(function (err) {
        if (status) {
          status.textContent = err && err.message ? err.message : 'ثبت سفارش ناموفق بود. لطفاً دوباره تلاش کنید.';
          status.style.color = 'var(--danger)';
        }
        U.toast('ثبت سفارش ناموفق بود', 'error');
      }).then(function () {
        setLoading(submitBtn, false);
      });
    });

    U.$$('input, select, textarea', form).forEach(function (field) {
      field.addEventListener('input', function () { if (field.getAttribute('aria-invalid') === 'true') setError(field, ''); });
      field.addEventListener('change', function () { if (field.getAttribute('aria-invalid') === 'true') setError(field, ''); });
    });
  };
})(window, document);
