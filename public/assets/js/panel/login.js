/* صفحه ورود مدیر — اعتبارسنجی، ورود امن و هدایت به پنل مقصد */
(function (window, document) {
  'use strict';

  var AJ = window.AJ;
  var U = AJ.utils;

  function setError(field, message) {
    var err = document.getElementById(field.id + 'Error');
    if (err) err.textContent = message || '';
    field.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function showAlert(message) {
    var box = document.getElementById('loginAlert');
    var txt = document.getElementById('loginAlertText');
    if (!box || !txt) return;
    txt.textContent = message || '';
    box.classList.toggle('is-show', !!message);
  }

  function setLoading(btn, loading) {
    if (loading) {
      btn.dataset.label = btn.textContent;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> در حال بررسی…';
    } else {
      btn.disabled = false;
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
    }
  }

  function nextTarget() {
    var next = new URLSearchParams(window.location.search).get('next') || '';
    if (next === '/crm' || next === '/admin') return next;
    return '/admin';
  }

  function boot() {
    var form = document.getElementById('loginForm');
    var username = document.getElementById('loginUsername');
    var password = document.getElementById('loginPassword');
    var submit = document.getElementById('loginSubmit');
    var toggle = document.getElementById('passwordToggle');

    // اگر نشست فعال است، مستقیم به مقصد برو
    AJ.api.me().then(function () {
      window.location.replace(nextTarget());
    }).catch(function () { /* نشست فعالی وجود ندارد */ });

    if (toggle) {
      toggle.addEventListener('click', function () {
        var show = password.type === 'password';
        password.type = show ? 'text' : 'password';
        toggle.setAttribute('aria-pressed', String(show));
        toggle.setAttribute('aria-label', show ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور');
        toggle.innerHTML = U.icon(show ? 'eye-off' : 'eye', 18);
        password.focus();
      });
    }

    [username, password].forEach(function (field) {
      field.addEventListener('input', function () { if (field.getAttribute('aria-invalid') === 'true') setError(field, ''); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      showAlert('');
      var ok = true;
      if (!username.value.trim()) { setError(username, 'نام کاربری را وارد کنید.'); ok = false; } else setError(username, '');
      if (password.value.length < 8) { setError(password, 'رمز عبور باید حداقل ۸ کاراکتر باشد.'); ok = false; } else setError(password, '');
      if (!ok) { (form.querySelector('[aria-invalid="true"]') || username).focus(); return; }

      setLoading(submit, true);
      AJ.api.login(username.value.trim(), password.value).then(function () {
        U.toast('خوش آمدید! در حال ورود به پنل…', 'success');
        window.location.replace(nextTarget());
      }).catch(function (err) {
        showAlert(err && err.message ? err.message : 'ورود ناموفق بود.');
        password.value = '';
        password.focus();
        setLoading(submit, false);
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);
