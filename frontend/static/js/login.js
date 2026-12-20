/*
 * Login page: log in, register, forgot / reset password, "Continue with Google"
 * and the signed-in card. Everything is drawn into #card from the dictionary
 * below (English and Hindi, like the rest of the site).
 *
 * URL parameters:  ?lang=hi   ?next=/app (where to go after logging in)
 *                  ?reset=TOKEN&email=...   (the link in the reset email)
 */
(function () {
  'use strict';

  var Auth = window.AashrayAuth;
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  var lang = params.get('lang') === 'hi' ? 'hi' : 'en';
  var resetToken = params.get('reset');
  var resetEmail = (params.get('email') || '').trim().toLowerCase();
  var view = resetToken ? 'rs' : 'li';       // li | rg | fg | rs | in
  var notice = null;                          // {kind, text} shown after the next draw
  var googleReady = false, reading = false;
  var EMAIL = /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/;

  var T = {
    en: {
      title: 'Log in – Aashray', home: 'Home',
      li: 'Log In', rg: 'Register',
      hLi: 'Welcome back to Aashray', sLi: 'Access your saved housing repairs, 3D models, and cost estimates.',
      or: 'or continue with email',
      em: 'Email Address', emPh: 'Enter your email address',
      pw: 'Password', pwPh: 'Enter your password', forgot: 'Forgot password?',
      newTo: 'New to Aashray?', create: 'Create an account',
      hRg: 'Create your Aashray account', sRg: 'Save your repair plans, 3D models and cost estimates.',
      nm: 'Full name', nmPh: 'Enter your full name', pwPhRg: 'At least 8 characters', btnRg: 'Create account',
      have: 'Already have an account?', loginLnk: 'Log in',
      hFg: 'Reset your password', sFg: 'Enter your email address and we will send you a link to choose a new password.',
      btnFg: 'Send reset link', back: 'Back to log in',
      sent: 'If an account exists for this email, a reset link is on its way. Please check your inbox and spam folder.',
      hRs: 'Choose a new password', sRs: 'Use at least 8 characters.', npw: 'New password', btnRs: 'Save new password',
      resetDone: 'Your password has been changed and you are logged in.',
      hIn: 'You are logged in', open: 'Open repair guide', out: 'Log out',
      show: 'Show password', hide: 'Hide password',
      emailBad: 'Please enter a valid email address.', nameBad: 'Please enter your name.',
      pwBad: 'Password must be at least 8 characters.', chk: 'Please check the details you entered.',
      taken: 'An account with this email already exists. Please log in.',
      wrong: 'Email or password is incorrect.',
      many: 'Too many attempts. Please wait a few minutes and try again.',
      down: 'Accounts are not available right now. Please try again later.',
      net: 'Cannot reach the server. Check your internet connection.',
      resetBad: 'This reset link is invalid or has expired. Please request a new one.',
      gFail: 'Google sign-in did not work. Please try again.',
      wait: 'Please wait…'
    },
    hi: {
      title: 'लॉग इन – आश्रय', home: 'होम',
      li: 'लॉग इन', rg: 'रजिस्टर',
      hLi: 'आश्रय में वापस स्वागत है', sLi: 'अपनी सहेजी हुई मरम्मत योजनाएँ, 3D मॉडल और खर्च का अनुमान देखें।',
      or: 'या ईमेल से जारी रखें',
      em: 'ईमेल पता', emPh: 'अपना ईमेल पता लिखें',
      pw: 'पासवर्ड', pwPh: 'अपना पासवर्ड लिखें', forgot: 'पासवर्ड भूल गए?',
      newTo: 'आश्रय में नए हैं?', create: 'खाता बनाएँ',
      hRg: 'अपना आश्रय खाता बनाएँ', sRg: 'अपनी मरम्मत योजनाएँ, 3D मॉडल और खर्च का अनुमान सहेजें।',
      nm: 'पूरा नाम', nmPh: 'अपना पूरा नाम लिखें', pwPhRg: 'कम से कम 8 अक्षर', btnRg: 'खाता बनाएँ',
      have: 'पहले से खाता है?', loginLnk: 'लॉग इन करें',
      hFg: 'पासवर्ड रीसेट करें', sFg: 'अपना ईमेल पता लिखें, हम नया पासवर्ड चुनने का लिंक भेजेंगे।',
      btnFg: 'रीसेट लिंक भेजें', back: 'लॉग इन पर वापस जाएँ',
      sent: 'अगर इस ईमेल से खाता है, तो रीसेट लिंक भेज दिया गया है। कृपया इनबॉक्स और स्पैम फ़ोल्डर देखें।',
      hRs: 'नया पासवर्ड चुनें', sRs: 'कम से कम 8 अक्षर रखें।', npw: 'नया पासवर्ड', btnRs: 'नया पासवर्ड सहेजें',
      resetDone: 'आपका पासवर्ड बदल गया है और आप लॉग इन हैं।',
      hIn: 'आप लॉग इन हैं', open: 'मरम्मत गाइड खोलें', out: 'लॉग आउट',
      show: 'पासवर्ड दिखाएँ', hide: 'पासवर्ड छिपाएँ',
      emailBad: 'कृपया सही ईमेल पता लिखें।', nameBad: 'कृपया अपना नाम लिखें।',
      pwBad: 'पासवर्ड कम से कम 8 अक्षर का होना चाहिए।', chk: 'कृपया लिखी गई जानकारी जाँच लें।',
      taken: 'इस ईमेल से खाता पहले से है। कृपया लॉग इन करें।',
      wrong: 'ईमेल या पासवर्ड सही नहीं है।',
      many: 'बहुत ज़्यादा कोशिशें हुईं। कुछ मिनट रुककर फिर कोशिश करें।',
      down: 'खाते अभी उपलब्ध नहीं हैं। कृपया बाद में फिर कोशिश करें।',
      net: 'सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचें।',
      resetBad: 'यह रीसेट लिंक गलत है या समाप्त हो चुका है। कृपया नया लिंक मँगवाएँ।',
      gFail: 'Google से लॉग इन नहीं हो सका। कृपया फिर कोशिश करें।',
      wait: 'कृपया प्रतीक्षा करें…'
    }
  };

  var EYE = '<svg class="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>' +
            '<svg class="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10.5 6 10.5 6a17 17 0 0 1-3.2 3.7M6.6 6.7C3.7 8.5 1.5 12 1.5 12s4 7 10.5 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  function t() { return T[lang]; }
  function esc(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Only same-site paths are accepted for ?next=, so the page cannot be used to bounce people elsewhere. */
  function nextUrl() {
    var n = params.get('next');
    var path = n && /^\/(?![\/\\])/.test(n) ? n : '/app';
    var u = new URL(path, location.origin);
    if (lang === 'hi' && !u.searchParams.has('lang')) u.searchParams.set('lang', 'hi');
    return u.pathname + u.search + u.hash;
  }
  function done() { location.href = nextUrl(); }

  /* ---------------------------------------------------------------- views */
  function field(id, label, type, ph, ac, value) {
    return '<div class="field"><label for="' + id + '">' + label + '</label>' +
      '<input id="' + id + '" type="' + type + '" placeholder="' + esc(ph) + '" autocomplete="' + ac + '"' +
      (value ? ' value="' + esc(value) + '"' : '') + (type === 'email' ? ' inputmode="email" autocapitalize="none" spellcheck="false"' : '') + '></div>';
  }
  function pwField(id, label, ph, ac, extra) {
    return '<div class="field"><div class="field-head"><label for="' + id + '">' + label + '</label>' + (extra || '') + '</div>' +
      '<div class="pw"><input id="' + id + '" type="password" placeholder="' + esc(ph) + '" autocomplete="' + ac + '" maxlength="128">' +
      '<button type="button" class="eye" data-eye aria-pressed="false" aria-label="' + t().show + '">' + EYE + '</button></div></div>';
  }
  function tabs() {
    var x = t();
    return '<div class="tabs" role="tablist">' +
      '<button type="button" role="tab" data-view="li" aria-selected="' + (view === 'li') + '">' + x.li + '</button>' +
      '<button type="button" role="tab" data-view="rg" aria-selected="' + (view === 'rg') + '">' + x.rg + '</button></div>';
  }
  function head(h, s) { return '<h1>' + h + '</h1><p class="sub">' + s + '</p><div id="msg" class="msg"></div>'; }
  function googleBox() {
    return '<div class="gbox" id="gBox" hidden><div id="gBtn"></div><div class="divider"><span>' + t().or + '</span></div></div>';
  }
  function submitBtn(label) { return '<button class="btn submit" type="submit">' + label + '</button>'; }

  function html() {
    var x = t(), u = Auth.user();

    if (view === 'in' && u) {
      return '<h1>' + x.hIn + '</h1><p class="sub who"><b>' + esc(u.name) + '</b><br>' + esc(u.email) + '</p><div id="msg" class="msg"></div>' +
        '<div class="stack"><a class="btn" href="' + esc(nextUrl()) + '">' + x.open + '</a>' +
        '<button class="btn ghost" type="button" id="out">' + x.out + '</button></div>';
    }
    if (view === 'rg') {
      return tabs() + head(x.hRg, x.sRg) + googleBox() + '<form id="f" novalidate>' +
        field('fN', x.nm, 'text', x.nmPh, 'name') + field('fE', x.em, 'email', x.emPh, 'email') +
        pwField('fP', x.pw, x.pwPhRg, 'new-password') + submitBtn(x.btnRg) + '</form>' +
        '<p class="alt">' + x.have + ' <button type="button" class="lnk" data-view="li">' + x.loginLnk + '</button></p>';
    }
    if (view === 'fg') {
      return head(x.hFg, x.sFg) + '<form id="f" novalidate>' + field('fE', x.em, 'email', x.emPh, 'email') + submitBtn(x.btnFg) + '</form>' +
        '<p class="alt"><button type="button" class="lnk" data-view="li">' + x.back + '</button></p>';
    }
    if (view === 'rs') {
      return head(x.hRs, x.sRs) + '<form id="f" novalidate>' + pwField('fP', x.npw, x.pwPhRg, 'new-password') + submitBtn(x.btnRs) + '</form>';
    }
    return tabs() + head(x.hLi, x.sLi) + googleBox() + '<form id="f" novalidate>' +
      field('fE', x.em, 'email', x.emPh, 'email') +
      pwField('fP', x.pw, x.pwPh, 'current-password', '<button type="button" class="lnk" data-view="fg">' + x.forgot + '</button>') +
      submitBtn(x.li) + '</form>' +
      '<p class="alt">' + x.newTo + ' <button type="button" class="lnk" data-view="rg">' + x.create + '</button></p>';
  }

  /* ---------------------------------------------------------------- draw */
  function showMsg(kind, text) {
    var m = $('#msg');
    if (!m) return;
    m.className = 'msg ' + kind;
    m.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    m.textContent = text;
  }

  function render() {
    var x = t();
    document.documentElement.lang = lang;
    document.title = x.title;
    $('#homeLink').textContent = x.home;
    $('#homeLink').href = $('#logo').href = '/' + (lang === 'hi' ? '?lang=hi' : '');

    $('#card').innerHTML = html();
    bind();
    if (notice) { showMsg(notice.kind, notice.text); notice = null; }
    renderGoogle();
    var first = $('#f input');
    if (first && matchMedia('(pointer:fine)').matches) first.focus();
  }

  function go(v) { view = v; notice = null; render(); }

  function bind() {
    document.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { go(b.dataset.view); }; });
    document.querySelectorAll('[data-eye]').forEach(function (b) {
      b.onclick = function () {
        var input = b.parentElement.querySelector('input');
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        b.setAttribute('aria-pressed', String(show));
        b.setAttribute('aria-label', show ? t().hide : t().show);
      };
    });
    var f = $('#f');
    if (f) f.onsubmit = function (e) { e.preventDefault(); submit(); };
    var out = $('#out');
    if (out) out.onclick = function () { out.disabled = true; Auth.logout().then(function () { go('li'); }, function () { out.disabled = false; }); };
  }

  /* -------------------------------------------------------------- actions */
  function errText(e) {
    var x = t();
    if (e.kind === 'network') return x.net;
    if (e.status === 409) return x.taken;
    if (e.status === 401) return x.wrong;
    if (e.status === 429) return x.many;
    if (e.status === 400) return x.resetBad;
    if (e.status === 422) return x.chk;
    return x.down;
  }

  function submit() {
    var x = t(), btn = $('#f .submit');
    var val = function (id) { var e = $('#' + id); return e ? e.value : ''; };
    var email = (view === 'rs' ? resetEmail : val('fE')).trim().toLowerCase();
    var pw = val('fP');

    function run(promise, ok) {
      btn.disabled = true;
      showMsg('ok', x.wait);
      promise.then(ok, function (e) { btn.disabled = false; showMsg('err', errText(e)); });
    }

    if (view === 'rg') {
      var name = val('fN').trim();
      if (!name) return showMsg('err', x.nameBad);
      if (!EMAIL.test(email)) return showMsg('err', x.emailBad);
      if (pw.length < 8) return showMsg('err', x.pwBad);
      return run(Auth.register(name, email, pw), done);
    }
    if (view === 'fg') {
      if (!EMAIL.test(email)) return showMsg('err', x.emailBad);
      return run(Auth.forgot(email), function () { btn.disabled = false; showMsg('ok', x.sent); });
    }
    if (view === 'rs') {
      if (pw.length < 8) return showMsg('err', x.pwBad);
      return run(Auth.reset(email, resetToken, pw), function () {
        history.replaceState(null, '', location.pathname + (lang === 'hi' ? '?lang=hi' : ''));
        resetToken = null;
        view = 'in';
        notice = { kind: 'ok', text: t().resetDone };
        render();
      });
    }
    if (!EMAIL.test(email)) return showMsg('err', x.emailBad);
    if (!pw) return showMsg('err', x.wrong);
    run(Auth.login(email, pw), done);
  }

  /* ------------------------------------------------------ Google sign-in */
  function onGoogle(resp) {
    Auth.google(resp.credential).then(done, function (e) {
      showMsg('err', e.kind === 'network' ? t().net : e.status === 429 ? t().many : e.status === 503 ? t().down : t().gFail);
    });
  }

  function loadGoogle() {
    return new Promise(function (resolve, reject) {
      if (window.google && google.accounts && google.accounts.id) return resolve();
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function renderGoogle() {
    var box = $('#gBox'), btn = $('#gBtn');
    if (!googleReady || !box) return;
    box.hidden = false;
    btn.innerHTML = '';
    google.accounts.id.renderButton(btn, {
      type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular', logo_alignment: 'center',
      text: view === 'rg' ? 'signup_with' : 'continue_with',
      width: Math.min(400, Math.max(200, box.clientWidth || 400)),
      locale: lang
    });
  }

  /* The button only appears when the server has a Google client id AND Google's script loaded. */
  function startGoogle() {
    Auth.config().then(function (c) {
      if (!c || !c.google_client_id) return;
      return loadGoogle().then(function () {
        google.accounts.id.initialize({ client_id: c.google_client_id, callback: onGoogle });
        googleReady = true;
        renderGoogle();
      });
    }).catch(function () { /* no Google button; email login still works */ });
  }

  /* ----------------------------------------------------- voice / language */
  function mark(on) { document.querySelectorAll('[data-read]').forEach(function (b) { b.classList.toggle('on', on); }); }
  function read() {
    var ss = window.speechSynthesis;
    if (!ss) return;
    if (reading) { ss.cancel(); reading = false; mark(false); return; }
    var text = Array.prototype.map.call($('#card').querySelectorAll('h1,.sub,label'), function (e) { return e.textContent.trim(); })
      .filter(Boolean).join('. ');
    var u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    u.onend = u.onerror = function () { reading = false; mark(false); };
    reading = true;
    mark(true);
    ss.speak(u);
  }
  document.querySelectorAll('[data-read]').forEach(function (b) { b.onclick = read; });

  $('#lang').onclick = function () {
    lang = lang === 'hi' ? 'en' : 'hi';
    params.set('lang', lang);
    history.replaceState(null, '', location.pathname + '?' + params.toString());
    if (window.speechSynthesis) { speechSynthesis.cancel(); reading = false; mark(false); }
    render();
  };

  /* ---------------------------------------------------------------- start */
  Auth.ready.then(function () {
    if (Auth.user() && view !== 'rs') view = 'in';
    render();
    startGoogle();
  });
})();