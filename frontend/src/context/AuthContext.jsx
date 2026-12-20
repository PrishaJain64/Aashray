/*
 * AuthContext - who is signed in, for every page.
 *
 * The login is an httpOnly cookie set by the backend, so nothing secret is kept
 * in JavaScript. On start the provider asks the server who you are
 * (GET /api/auth/me) and keeps the answer in state.
 *
 *   const { user, ready, login, register, google, forgot, reset, logout, config } = useAuth();
 *
 *   user    -> {name, email}, or null when signed out (or not known yet)
 *   ready   -> false until the first check has finished, so the UI can avoid
 *              flashing "Login" at somebody who is in fact signed in
 *
 * Failed requests reject with an ApiError (.status is the HTTP code, or
 * .kind === 'network').
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, ready: false });

  useEffect(() => {
    let alive = true;
    authApi.me().then(
      (d) => alive && setState({ user: (d && d.user) || null, ready: true }),
      () => alive && setState({ user: null, ready: true })
    );
    return () => {
      alive = false;
    };
  }, []);

  const actions = useMemo(() => {
    const signedIn = (d) => {
      setState({ user: d.user, ready: true });
      return d.user;
    };
    return {
      config: authApi.config,
      register: (name, email, password) => authApi.register(name, email, password).then(signedIn),
      login: (email, password) => authApi.login(email, password).then(signedIn),
      google: (credential) => authApi.google(credential).then(signedIn),
      forgot: authApi.forgot,
      reset: (email, token, password) => authApi.reset(email, token, password).then(signedIn),
      logout: () => authApi.logout().then(() => setState({ user: null, ready: true })),
    };
  }, []);

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
