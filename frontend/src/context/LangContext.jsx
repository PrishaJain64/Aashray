/*
 * LangContext - English / हिंदी, shared by every page, so the language you pick
 * on one page is still selected on the next one.
 *
 *   const { lang, idx, setLang, toggle } = useLang();
 *   lang -> 'en' | 'hi'        idx -> 0 | 1  (index into [English, हिंदी] pairs)
 *
 * A link such as /?lang=hi starts the site in Hindi.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const LangContext = createContext(null);

function stopSpeaking() {
  if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() =>
    new URLSearchParams(window.location.search).get('lang') === 'hi' ? 'hi' : 'en'
  );

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next) => {
    stopSpeaking();
    setLangState(next === 'hi' ? 'hi' : 'en');
  }, []);

  const toggle = useCallback(() => {
    stopSpeaking();
    setLangState((l) => (l === 'hi' ? 'en' : 'hi'));
  }, []);

  const value = useMemo(
    () => ({ lang, idx: lang === 'hi' ? 1 : 0, setLang, toggle }),
    [lang, setLang, toggle]
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside <LangProvider>');
  return ctx;
}
