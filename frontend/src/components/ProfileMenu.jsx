/*
 * ProfileMenu - the profile control in the page header. It follows the sign-in
 * state, so the home page and the repair page always agree:
 *
 *   checking   -> a neutral placeholder (no flash of "Login" for a signed-in person)
 *   signed out -> a Login / Register button that opens /login and comes back here afterwards
 *   signed in  -> the person's initial (and first name on the home page); it opens
 *                 a small menu with their name, email, Past history (their saved photos),
 *                 a link to the other page and Log out
 *
 * variant="home"    pill button, used in the home page header
 * variant="repair"  round button, used in the repair guide header
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';

const TEXT = {
  en: {
    login: 'Login / Register',
    loginS: 'Login',
    loginAria: 'Log in or register',
    profile: 'Profile',
    signedInAs: 'Signed in as',
    logout: 'Log out',
    loggingOut: 'Logging out…',
    guide: 'Repair guide',
    history: 'Past history',
    home: 'Home',
    checking: 'Checking sign-in',
  },
  hi: {
    login: 'लॉगिन / रजिस्टर',
    loginS: 'लॉगिन',
    loginAria: 'लॉगिन या रजिस्टर करें',
    profile: 'प्रोफ़ाइल',
    signedInAs: 'इस खाते से लॉग इन',
    logout: 'लॉग आउट',
    loggingOut: 'लॉग आउट हो रहा है…',
    guide: 'मरम्मत गाइड',
    history: 'पिछला इतिहास',
    home: 'होम',
    checking: 'लॉगिन की जाँच हो रही है',
  },
};

const PersonIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
  </svg>
);

const Chevron = () => (
  <svg className="profile-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const initialOf = (user) => [...(user.name || user.email || '?').trim()][0].toUpperCase();
const firstNameOf = (user) => (user.name || '').trim().split(/\s+/)[0] || user.email;

export default function ProfileMenu({ variant = 'home' }) {
  const { user, ready, logout } = useAuth();
  const { lang } = useLang();
  const t = TEXT[lang];
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);

  // the menu is closed by a page change, by signing in or out ...
  useEffect(() => {
    setOpen(false);
  }, [location.pathname, user]);

  // ... by a click or focus outside it, and by the Escape key
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => rootRef.current && !rootRef.current.contains(e.target);
    const onPointer = (e) => outside(e) && setOpen(false);
    const onFocus = (e) => outside(e) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        if (triggerRef.current) triggerRef.current.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function onLogout() {
    setBusy(true);
    try {
      await logout();
    } catch (e) {
      /* still signed in; the menu stays so the person can try again */
    } finally {
      setBusy(false);
    }
  }

  /* ---- 1. still asking the server who this is ---- */
  if (!ready) {
    return <span className={`profile-skeleton profile-skeleton--${variant}`} role="status" aria-label={t.checking} />;
  }

  /* ---- 2. signed out ---- */
  if (!user) {
    const to = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
    if (variant === 'repair') {
      return (
        <Link className="pbtn profile-guest" to={to} aria-label={t.loginAria} title={t.loginS}>
          <PersonIcon />
        </Link>
      );
    }
    return (
      <Link id="auth" className="btn sm" to={to}>
        <span className="full">{t.login}</span>
        <span className="short">{t.loginS}</span>
      </Link>
    );
  }

  /* ---- 3. signed in ---- */
  const isHome = variant === 'home';
  return (
    <div className={`profile profile--${variant}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="profile-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t.profile}: ${user.name || user.email}`}
        title={user.name || user.email}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="profile-avatar" aria-hidden="true">
          {initialOf(user)}
        </span>
        {isHome && <span className="profile-name">{firstNameOf(user)}</span>}
        {isHome && <Chevron />}
      </button>

      {open && (
        <div className="profile-menu" role="menu" aria-label={t.profile}>
          <div className="profile-who">
            <span className="profile-who-label">{t.signedInAs}</span>
            <b>{user.name}</b>
            <span className="profile-email">{user.email}</span>
          </div>
          <Link role="menuitem" className="profile-item" to="/history">
            {t.history}
          </Link>
          <Link role="menuitem" className="profile-item" to={isHome ? '/app' : '/'}>
            {isHome ? t.guide : t.home}
          </Link>
          <button role="menuitem" type="button" className="profile-item profile-logout" onClick={onLogout} disabled={busy}>
            {busy ? t.loggingOut : t.logout}
          </button>
        </div>
      )}
    </div>
  );
}
