/* ==========================================================================
   لایه ارتباط با API واقعی (بدون حالت نمایشی) — همه درخواست‌ها به Worker
   ========================================================================== */
(function (window) {
  'use strict';

  var AJ = (window.AJ = window.AJ || {});

  var api = {
    csrfToken: '',
    user: null
  };

  function request(method, path, body) {
    var headers = { 'Accept': 'application/json' };
    var hasBody = body !== undefined && method !== 'GET' && method !== 'HEAD';
    if (hasBody) headers['Content-Type'] = 'application/json';
    if (api.csrfToken && method !== 'GET' && method !== 'HEAD') headers['X-CSRF-Token'] = api.csrfToken;

    return fetch(path, {
      method: method,
      credentials: 'same-origin',
      headers: headers,
      body: hasBody ? JSON.stringify(body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || data.ok === false) {
          var err = new Error(data.error || ('خطا در ارتباط با سرور (' + res.status + ')'));
          err.status = res.status;
          err.errors = data.errors || null;
          throw err;
        }
        return data;
      });
    });
  }

  api.request = request;
  api.get = function (path) { return request('GET', path); };
  api.post = function (path, body) { return request('POST', path, body); };
  api.put = function (path, body) { return request('PUT', path, body); };
  api.del = function (path) { return request('DELETE', path); };

  api.login = function (username, password) {
    return request('POST', '/api/auth/login', { username: username, password: password }).then(function (res) {
      api.user = res.user;
      api.csrfToken = res.csrfToken || '';
      return res;
    });
  };
  api.logout = function () {
    return request('POST', '/api/auth/logout', {}).then(function () {
      api.user = null;
      api.csrfToken = '';
    });
  };
  api.me = function () {
    return request('GET', '/api/auth/me').then(function (res) {
      api.user = res.user;
      api.csrfToken = res.csrfToken || '';
      return res;
    });
  };

  /* ---------- API عمومی ---------- */
  api.public = {
    site: function () { return request('GET', '/api/public/site').then(function (r) { return r.data; }); },
    projects: function (category) {
      return request('GET', '/api/public/projects' + (category ? '?category=' + encodeURIComponent(category) : '')).then(function (r) { return r.data; });
    },
    project: function (slug) { return request('GET', '/api/public/projects/' + encodeURIComponent(slug)).then(function (r) { return r.data; }); },
    articles: function (params) {
      var q = [];
      Object.keys(params || {}).forEach(function (k) {
        if (params[k] !== '' && params[k] != null) q.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
      });
      return request('GET', '/api/public/articles' + (q.length ? '?' + q.join('&') : '')).then(function (r) { return r.data; });
    },
    article: function (slug) { return request('GET', '/api/public/articles/' + encodeURIComponent(slug)).then(function (r) { return r.data; }); },
    services: function () { return request('GET', '/api/public/services').then(function (r) { return r.data; }); },
    service: function (slug) { return request('GET', '/api/public/services/' + encodeURIComponent(slug)).then(function (r) { return r.data; }); },
    products: function () { return request('GET', '/api/public/products').then(function (r) { return r.data; }); },
    product: function (slug) { return request('GET', '/api/public/products/' + encodeURIComponent(slug)).then(function (r) { return r.data; }); },
    page: function (slug) { return request('GET', '/api/public/pages/' + encodeURIComponent(slug)).then(function (r) { return r.data; }); },
    contact: function (payload) { return request('POST', '/api/public/contact', payload); },
    join: function (payload) { return request('POST', '/api/public/members', payload); },
    order: function (payload) { return request('POST', '/api/public/orders', payload); },
    track: function (payload) { return request('POST', '/api/public/track', payload); }
  };

  AJ.api = api;
})(window);
