/*
 * AashrayAuth - who is signed in, on every page.
 *
 * The login is an httpOnly cookie set by the backend, so nothing secret is
 * kept in JavaScript. This file asks the server who you are and sends the
 * account requests.
 *
 *   AashrayAuth.user()                  -> {name, email} or null
 *   AashrayAuth.ready                   -> Promise, resolved after the first check
 *   AashrayAuth.onChange(fn)            -> fn(user) now (once known) and on every change
 *   AashrayAuth.config()                -> Promise of {google_client_id}
 *   AashrayAuth.register(name, email, password)
 *   AashrayAuth.login(email, password)
 *   AashrayAuth.google(credential)      -> Google ID token from "Continue with Google"
 *   AashrayAuth.forgot(email)           -> asks for a reset link by email
 *   AashrayAuth.reset(email, token, password)
 *   AashrayAuth.logout()
 *
 * Failed requests reject with an Error that has .status (HTTP code) or
 * .kind === 'network'.
 */
(function () {
  'use strict';

  var BASE = (window.AASHRAY_API_BASE || '').replace(/\/$/, '');
  var current = null, known = false, listeners = [];

  function set(user) {
    current = user || null;
    known = true;
    listeners.slice().forEach(function (fn) { fn(current); });
  }

  function call(path, method, body) {
    var init = { method: method, credentials: 'include', headers: {} };
    if (body) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    return fetch(BASE + path, init).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        if (!res.ok) {
          var e = new Error((data && typeof data.detail === 'string' && data.detail) || res.statusText);
          e.status = res.status;
          throw e;
        }
        return data;
      });
    }, function () {
      var e = new Error('network');
      e.kind = 'network';
      throw e;
    });
  }

  function signedIn(d) { set(d.user); return d.user; }

  var ready = call('/api/auth/me', 'GET').then(
    function (d) { set(d && d.user); },
    function () { set(null); }
  );

  window.AashrayAuth = {
    ready: ready,
    user: function () { return current; },
    onChange: function (fn) {
      listeners.push(fn);
      if (known) fn(current);
    },
    config: function () { return call('/api/auth/config', 'GET'); },
    register: function (name, email, password) {
      return call('/api/auth/register', 'POST', { name: name, email: email, password: password }).then(signedIn);
    },
    login: function (email, password) {
      return call('/api/auth/login', 'POST', { email: email, password: password }).then(signedIn);
    },
    google: function (credential) {
      return call('/api/auth/google', 'POST', { credential: credential }).then(signedIn);
    },
    forgot: function (email) {
      return call('/api/auth/forgot-password', 'POST', { email: email });
    },
    reset: function (email, token, password) {
      return call('/api/auth/reset-password', 'POST', { email: email, token: token, password: password }).then(signedIn);
    },
    logout: function () {
      return call('/api/auth/logout', 'POST').then(function () { set(null); });
    }
  };
})();