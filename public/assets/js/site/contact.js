/* صفحه تماس — کارت‌های ارتباطی، فرم پیام و فرم عضویت خبرنامه */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;

  function setError(field, message) {
    var err = document.getElementById(field.id + 'Error');
    if (err) err.textContent = message || '';
    field.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function fillSelect(select, options) {
    if (!select || !Array.isArray(options)) return;
    select.innerHTML = options.map(function (o) {
      var value = typeof o === 'string' ? o : o.id;
      var label = typeof o === 'string' ? o : o.label;
      return '<option value="' + U.escapeHtml(value) + '">' + U.escapeHtml(label) + '</option>';
    }).join('');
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

  function renderContacts(site) {
    var wrap = document.getElementById('contactCards');
    if (!wrap) return;
    var list = (site && site.contacts) || [];
    wrap.innerHTML = list.map(function (c) {
      var external = /^https?:/.test(c.href || '');
      return '<div class="contact-item">' +
        '<a class="contact-link" href="' + U.escapeHtml(c.href || '#') + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
          '<span class="contact-icon" aria-hidden="true">' + U.icon(c.icon || 'globe', 18) + '</span>' +
          '<span class="contact-meta"><span>' + U.escapeHtml(c.label) + '</span><strong>' + U.escapeHtml(c.value) + '</strong></span>' +
        '</a>' +
        '<button type="button" class="copy-btn" data-copy="' + U.escapeHtml(c.copy || c.value) + '" aria-label="کپی ' + U.escapeHtml(c.label) + '">کپی</button>' +
      '</div>';
    }).join('');
  }

  function initContactForm() {
    var form = document.getElementById('contactForm');
    if (!form) return;
    var status = document.getElementById('contactStatus');
    var submitBtn = form.querySelector('button[type="submit"]');
    var messageField = document.getElementById('contactMessage');
    var counter = document.getElementById('contactMessageCount');

    if (messageField && counter) {
      messageField.addEventListener('input', function () {
        counter.textContent = U.toFa(messageField.value.length) + ' / ' + U.toFa(2000);
      });
    }

    function validate() {
      var ok = true;
      var name = document.getElementById('contactName');
      var contact = document.getElementById('contactContact');
      var message = document.getElementById('contactMessage');
      var consent = document.getElementById('contactConsent');

      if (!U.isValidName(name.value)) { setError(name, 'نام را کامل و درست وارد کنید (حداقل ۲ حرف).'); ok = false; } else setError(name, '');
      if (!U.isValidContact(contact.value)) { setError(contact, 'شماره موبایل (۰۹xxxxxxxxx)، ایمیل یا آیدی تلگرام معتبر وارد کنید.'); ok = false; } else setError(contact, '');
      var text = U.cleanText(message.value, 2100);
      if (text.length < 10) { setError(message, 'متن پیام باید حداقل ۱۰ کاراکتر باشد.'); ok = false; }
      else if (text.length > 2000) { setError(message, 'متن پیام حداکثر ۲۰۰۰ کاراکتر باشد.'); ok = false; }
      else setError(message, '');
      if (!consent.checked) { setError(consent, 'برای ارسال، تأیید ذخیره اطلاعات لازم است.'); ok = false; } else setError(consent, '');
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
        name: U.cleanText(document.getElementById('contactName').value, 60),
        contact: U.cleanText(document.getElementById('contactContact').value, 80),
        subject: U.cleanText(document.getElementById('contactSubject').value, 100) || 'پیام از فرم تماس',
        message: U.cleanText(document.getElementById('contactMessage').value, 2000),
        consent: true,
        visitorId: AJ.tracker ? AJ.tracker.visitorId() : ''
      };

      setLoading(submitBtn, true, 'در حال ارسال…');
      if (status) { status.textContent = ''; status.style.color = ''; }

      AJ.api.public.contact(payload).then(function () {
        if (AJ.tracker) AJ.tracker.contactSubmit(payload.subject);
        form.reset();
        if (counter) counter.textContent = '۰ / ۲۰۰۰';
        document.getElementById('contactFormWrap').hidden = true;
        var success = document.getElementById('contactSuccess');
        success.hidden = false;
        var again = success.querySelector('[data-contact-again]');
        if (again) {
          again.focus();
          again.onclick = function () {
            success.hidden = true;
            document.getElementById('contactFormWrap').hidden = false;
            document.getElementById('contactName').focus();
          };
        }
        U.toast('پیام شما با موفقیت ثبت شد', 'success');
      }).catch(function (err) {
        if (status) {
          status.textContent = err && err.message ? err.message : 'ارسال پیام ناموفق بود. لطفاً دوباره تلاش کنید.';
          status.style.color = 'var(--danger)';
        }
        U.toast('ارسال ناموفق بود', 'error');
      }).then(function () {
        setLoading(submitBtn, false);
      });
    });

    U.$$('input, select, textarea', form).forEach(function (field) {
      field.addEventListener('input', function () { if (field.getAttribute('aria-invalid') === 'true') setError(field, ''); });
      field.addEventListener('change', function () { if (field.getAttribute('aria-invalid') === 'true') setError(field, ''); });
    });
  }

  function initJoinForm(settings) {
    var form = document.getElementById('joinForm');
    if (!form) return;
    fillSelect(document.getElementById('joinInterest'), (settings.form && settings.form.interests) || [{ id: 'all', label: 'همه حوزه‌ها' }]);
    var status = document.getElementById('joinStatus');
    var submitBtn = form.querySelector('button[type="submit"]');

    function validate() {
      var ok = true;
      var name = document.getElementById('joinName');
      var email = document.getElementById('joinEmail');
      var consent = document.getElementById('joinConsent');
      if (!U.isValidName(name.value)) { setError(name, 'نام را کامل وارد کنید.'); ok = false; } else setError(name, '');
      if (!U.isValidEmail(email.value)) { setError(email, 'ایمیل معتبر وارد کنید.'); ok = false; } else setError(email, '');
      if (!consent.checked) { setError(consent, 'برای عضویت، تأیید لازم است.'); ok = false; } else setError(consent, '');
      return ok;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var hp = form.querySelector('[name="website"]');
      if (hp && hp.value) return;
      if (!validate()) {
        if (status) { status.textContent = 'لطفاً خطاهای فرم را برطرف کنید.'; status.style.color = 'var(--danger)'; }
        return;
      }
      var payload = {
        name: U.cleanText(document.getElementById('joinName').value, 60),
        email: U.cleanText(document.getElementById('joinEmail').value, 120).toLowerCase(),
        interest: document.getElementById('joinInterest').value || 'all',
        consent: true,
        source: 'newsletter',
        visitorId: AJ.tracker ? AJ.tracker.visitorId() : ''
      };
      setLoading(submitBtn, true, 'در حال ثبت…');
      if (status) { status.textContent = ''; status.style.color = ''; }

      AJ.api.public.join(payload).then(function () {
        if (AJ.tracker) AJ.tracker.memberSignup(payload.interest);
        form.reset();
        if (status) {
          status.textContent = 'عضویت شما ثبت شد. از این پس نمونه‌کارها و پیشنهادهای ویژه را دریافت می‌کنید.';
          status.style.color = 'var(--accent)';
        }
        U.toast('عضویت با موفقیت انجام شد', 'success');
      }).catch(function (err) {
        if (status) {
          status.textContent = err && err.message ? err.message : 'ثبت عضویت ناموفق بود.';
          status.style.color = 'var(--danger)';
        }
      }).then(function () {
        setLoading(submitBtn, false);
      });
    });

    U.$$('input, select', form).forEach(function (field) {
      field.addEventListener('input', function () { if (field.getAttribute('aria-invalid') === 'true') setError(field, ''); });
    });
  }

  AJ.pages.contact = function (settings) {
    renderContacts(settings.site || {});
    initContactForm();
    initJoinForm(settings);
  };
})(window, document);
