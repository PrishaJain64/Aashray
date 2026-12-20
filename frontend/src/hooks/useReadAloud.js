/*
 * useReadAloud - text-to-speech with the browser's speechSynthesis.
 *
 *   const { reading, toggle } = useReadAloud();
 *   toggle(() => ({ text: '...', lang: 'hi-IN' }));   // start, or stop if already reading
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export default function useReadAloud() {
  const [reading, setReading] = useState(false);
  const readingRef = useRef(false);

  const set = useCallback((on) => {
    readingRef.current = on;
    setReading(on);
  }, []);

  const stop = useCallback(() => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    set(false);
  }, [set]);

  const toggle = useCallback(
    (getSpeech) => {
      const ss = window.speechSynthesis;
      if (!ss) return;
      if (readingRef.current || ss.speaking) {
        stop();
        return;
      }
      const { text, lang } = getSpeech();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.onend = u.onerror = () => set(false);
      set(true);
      ss.speak(u);
    },
    [set, stop]
  );

  // never keep talking after the page is gone
  useEffect(() => stop, [stop]);

  return { reading, toggle, stop };
}
