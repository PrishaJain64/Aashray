/*
 * Login page (route "/login"): log in, register, forgot / reset password,
 * "Continue with Google" and the signed-in card.
 *
 * URL parameters:  ?next=/app   where to go after logging in (same-site paths only)
 *                  ?reset=TOKEN&email=...   (the link in the reset email)
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import usePageStyles from '../hooks/usePageStyles';
import usePageMeta from '../hooks/usePageMeta';
import useReadAloud from '../hooks/useReadAloud';
import GoogleButton from '../components/GoogleButton';
import MicIcon from '../components/MicIcon';
import { T } from '../lib/loginText';

import homeCss from '../../static/css/home.css?inline';
import loginCss from '../../static/css/login.css?inline';

const EMAIL = /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/;

const EYE = (
  <>
    <svg className="on" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
    <svg className="off" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10.5 6 10.5 6a17 17 0 0 1-3.2 3.7M6.6 6.7C3.7 8.5 1.5 12 1.5 12s4 7 10.5 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  </>
);

function Field({ id, label, type, placeholder, autoComplete, value, onChange }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...(type === 'email' ? { inputMode: 'email', autoCapitalize: 'none', spellCheck: false } : {})}
      />
    </div>
  );
}

function PasswordField({ id, label, placeholder, autoComplete, value, onChange, extra, t }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        {extra}
      </div>
      <div className="pw">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={128}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="eye"
          aria-pressed={shown}
          aria-label={shown ? t.hide : t.show}
          onClick={() => setShown((s) => !s)}
        >
          {EYE}
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const ready = usePageStyles(homeCss, loginCss);
  const { user, ready: authReady, login, register, google, forgot, reset, logout } = useAuth();
  const { lang, toggle } = useLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const t = T[lang];
  usePageMeta(t.title, 'Log in or create your Aashray account to save housing repairs, 3D models and cost estimates.');

  const [resetToken, setResetToken] = useState(params.get('reset'));
  const resetEmail = (params.get('email') || '').trim().toLowerCase();
  const [view, setView] = useState(resetToken ? 'rs' : 'li'); // li | rg | fg | rs | in
  const [msg, setMsg] = useState(null); // { kind: 'ok' | 'err', text }
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');

  const formRef = useRef(null);
  const cardRef = useRef(null);
  const { reading, toggle: toggleReading } = useReadAloud();

  /* Only same-site paths are accepted for ?next=, so the page cannot be used to bounce people elsewhere. */
  const nextRaw = params.get('next');
  const nextPath = nextRaw && /^\/(?![/\\])/.test(nextRaw) ? nextRaw : '/app';
  const done = () => navigate(nextPath);

  /* Somebody already signed in who opens this page sees the account card (once, after the first check). */
  const started = useRef(false);
  useEffect(() => {
    if (!authReady || started.current) return;
    started.current = true;
    if (user && !resetToken) setView('in');
  }, [authReady, user, resetToken]);

  /* focus the first field when the form changes (not on touch screens, where it opens the keyboard) */
  useEffect(() => {
    const first = formRef.current && formRef.current.querySelector('input');
    if (first && window.matchMedia('(pointer:fine)').matches) first.focus();
  }, [view]);

  function go(v) {
    setView(v);
    setMsg(null);
  }

  function errText(e) {
    if (e.kind === 'network') return t.net;
    if (e.status === 409) return t.taken;
    if (e.status === 401) return t.wrong;
    if (e.status === 429) return t.many;
    if (e.status === 400) return t.resetBad;
    if (e.status === 422) return t.chk;
    return t.down;
  }

  function run(promise, ok) {
    setBusy(true);
    setMsg({ kind: 'ok', text: t.wait });
    promise.then(ok, (e) => {
      setBusy(false);
      setMsg({ kind: 'err', text: errText(e) });
    });
  }

  function submit(e) {
    e.preventDefault();
    const mail = (view === 'rs' ? resetEmail : email).trim().toLowerCase();
    const bad = (text) => setMsg({ kind: 'err', text });

    if (view === 'rg') {
      if (!name.trim()) return bad(t.nameBad);
      if (!EMAIL.test(mail)) return bad(t.emailBad);
      if (pw.length < 8) return bad(t.pwBad);
      return run(register(name.trim(), mail, pw), done);
    }
    if (view === 'fg') {
      if (!EMAIL.test(mail)) return bad(t.emailBad);
      return run(forgot(mail), () => {
        setBusy(false);
        setMsg({ kind: 'ok', text: t.sent });
      });
    }
    if (view === 'rs') {
      if (pw.length < 8) return bad(t.pwBad);
      return run(reset(mail, resetToken, pw), () => {
        setResetToken(null);
        navigate('/login', { replace: true }); // drop the token from the address bar
        setBusy(false);
        setView('in');
        setMsg({ kind: 'ok', text: t.resetDone });
      });
    }
    if (!EMAIL.test(mail)) return bad(t.emailBad);
    if (!pw) return bad(t.wrong);
    return run(login(mail, pw), done);
  }

  function onGoogle(resp) {
    google(resp.credential).then(done, (e) =>
      setMsg({
        kind: 'err',
        text: e.kind === 'network' ? t.net : e.status === 429 ? t.many : e.status === 503 ? t.down : t.gFail,
      })
    );
  }

  function onLogout() {
    setBusy(true);
    logout().then(
      () => {
        setBusy(false);
        go('li');
      },
      () => setBusy(false)
    );
  }

  const readCard = () =>
    toggleReading(() => ({
      text: Array.prototype.map
        .call(cardRef.current.querySelectorAll('h1,.sub,label'), (el) => el.textContent.trim())
        .filter(Boolean)
        .join('. '),
      lang: lang === 'hi' ? 'hi-IN' : 'en-IN',
    }));

  if (!ready) return null;

  const Msg = () => (
    <div id="msg" className={'msg' + (msg ? ' ' + msg.kind : '')} role={msg && msg.kind === 'err' ? 'alert' : 'status'}>
      {msg && msg.text}
    </div>
  );
  const Head = ({ h, s }) => (
    <>
      <h1>{h}</h1>
      <p className="sub">{s}</p>
      {Msg()}
    </>
  );
  const Tabs = () => (
    <div className="tabs" role="tablist">
      <button type="button" role="tab" aria-selected={view === 'li'} onClick={() => go('li')}>
        {t.li}
      </button>
      <button type="button" role="tab" aria-selected={view === 'rg'} onClick={() => go('rg')}>
        {t.rg}
      </button>
    </div>
  );
  const Submit = ({ label }) => (
    <button className="btn submit" type="submit" disabled={busy}>
      {label}
    </button>
  );
  const emailField = (
    <Field id="fE" label={t.em} type="email" placeholder={t.emPh} autoComplete="email" value={email} onChange={setEmail} />
  );
  const google_ = (signup) => (
    <GoogleButton signup={signup} lang={lang} onCredential={onGoogle} dividerText={t.or} />
  );

  let card;
  if (view === 'in' && user) {
    const toHome = nextPath === '/' || nextPath.startsWith('/?');
    card = (
      <>
        <h1>{t.hIn}</h1>
        <p className="sub who">
          <b>{user.name}</b>
          <br />
          {user.email}
        </p>
        {Msg()}
        <div className="stack">
          <Link className="btn" to={nextPath}>
            {toHome ? t.openHome : t.open}
          </Link>
          <button className="btn ghost" type="button" id="out" disabled={busy} onClick={onLogout}>
            {t.out}
          </button>
        </div>
      </>
    );
  } else if (view === 'rg') {
    card = (
      <>
        <Tabs />
        <Head h={t.hRg} s={t.sRg} />
        {google_(true)}
        <form id="f" ref={formRef} noValidate onSubmit={submit}>
          <Field id="fN" label={t.nm} type="text" placeholder={t.nmPh} autoComplete="name" value={name} onChange={setName} />
          {emailField}
          <PasswordField id="fP" label={t.pw} placeholder={t.pwPhRg} autoComplete="new-password" value={pw} onChange={setPw} t={t} />
          <Submit label={t.btnRg} />
        </form>
        <p className="alt">
          {t.have}{' '}
          <button type="button" className="lnk" onClick={() => go('li')}>
            {t.loginLnk}
          </button>
        </p>
      </>
    );
  } else if (view === 'fg') {
    card = (
      <>
        <Head h={t.hFg} s={t.sFg} />
        <form id="f" ref={formRef} noValidate onSubmit={submit}>
          {emailField}
          <Submit label={t.btnFg} />
        </form>
        <p className="alt">
          <button type="button" className="lnk" onClick={() => go('li')}>
            {t.back}
          </button>
        </p>
      </>
    );
  } else if (view === 'rs') {
    card = (
      <>
        <Head h={t.hRs} s={t.sRs} />
        <form id="f" ref={formRef} noValidate onSubmit={submit}>
          <PasswordField id="fP" label={t.npw} placeholder={t.pwPhRg} autoComplete="new-password" value={pw} onChange={setPw} t={t} />
          <Submit label={t.btnRs} />
        </form>
      </>
    );
  } else {
    card = (
      <>
        <Tabs />
        <Head h={t.hLi} s={t.sLi} />
        {google_(false)}
        <form id="f" ref={formRef} noValidate onSubmit={submit}>
          {emailField}
          <PasswordField
            id="fP"
            label={t.pw}
            placeholder={t.pwPh}
            autoComplete="current-password"
            value={pw}
            onChange={setPw}
            t={t}
            extra={
              <button type="button" className="lnk" onClick={() => go('fg')}>
                {t.forgot}
              </button>
            }
          />
          <Submit label={t.li} />
        </form>
        <p className="alt">
          {t.newTo}{' '}
          <button type="button" className="lnk" onClick={() => go('rg')}>
            {t.create}
          </button>
        </p>
      </>
    );
  }

  return (
    <>
      <header>
        <div className="wrap bar">
          <Link className="logo" to="/" id="logo" aria-label="Aashray home">
            <i role="img" aria-label="Aashray"></i>
          </Link>
          <button className="btn sm" id="lang" type="button" title="Switch language" onClick={toggle}>
            English / हिंदी
          </button>
          <button className={'mic' + (reading ? ' on' : '')} type="button" aria-label="Read this page aloud" onClick={readCard}>
            <MicIcon size={22} />
          </button>
          <Link className="btn sm ghost" id="homeLink" to="/">
            {t.home}
          </Link>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-card" id="card" aria-live="polite" ref={cardRef}>
          {card}
        </section>
      </main>

      <button className={'mic float' + (reading ? ' on' : '')} type="button" aria-label="Read this page aloud" onClick={readCard}>
        <MicIcon size={26} />
      </button>
    </>
  );
}
