/*
 * usePageStyles - gives each page its own stylesheet(s).
 *
 * home.css and main.css were written for separate HTML pages and both style
 * global things (body, header, .card, .logo ...). In a single-page app they must
 * not be active at the same time, so a page adds its CSS to <head> when it
 * appears and removes it again when it goes away.
 *
 *   const ready = usePageStyles(homeCss, profileCss);   // CSS imported with ?inline
 *   if (!ready) return null;                            // render once the CSS is in
 */
import { useLayoutEffect, useState } from 'react';

export default function usePageStyles(...sheets) {
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const nodes = sheets.map((css) => {
      const el = document.createElement('style');
      el.dataset.pageStyle = '';
      el.textContent = css;
      document.head.appendChild(el);
      return el;
    });
    setReady(true);
    return () => {
      nodes.forEach((n) => n.remove());
      setReady(false);
    };
    // The sheets are module-level constants of the page, they never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ready;
}
