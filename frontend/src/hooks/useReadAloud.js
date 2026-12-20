/*
 * useReadAloud - text-to-speech with the browser's speechSynthesis.
 *
 *   const { reading, toggle } = useReadAloud();
 *   toggle(() => ({ text: '...', lang: 'hi-IN' }));   // start, or stop if already reading
 *
 * Long text is cut into short sentences that are spoken one after another, so
 * the WHOLE text is read (browsers cut off or silently drop one very long
 * utterance), and the best voice for the language is chosen when one exists.
 * getSpeech may also return a Promise (e.g. while a translation is finishing),
 * and may return { segments: [{ text, lang }, ...] } to mix languages.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_CHUNK = 160;

/* split into sentences, then pack them (or cut long ones at commas / spaces) into chunks */
export function chunkText(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?।\n]+[.!?।]*/g) || [clean];
  const out = [];
  let cur = '';
  const push = () => {
    if (cur.trim()) out.push(cur.trim());
    cur = '';
  };
  for (const raw of sentences) {
    let s = raw.trim();
    if (!s) continue;
    while (s.length > MAX_CHUNK) {
      let cut = Math.max(s.lastIndexOf(',', MAX_CHUNK), s.lastIndexOf(';', MAX_CHUNK), s.lastIndexOf(' ', MAX_CHUNK));
      if (cut < 40) cut = MAX_CHUNK;
      push();
      out.push(s.slice(0, cut + 1).trim());
      s = s.slice(cut + 1).trim();
    }
    if ((cur + ' ' + s).length > MAX_CHUNK) push();
    cur += (cur ? ' ' : '') + s;
  }
  push();
  return out;
}

function pickVoice(lang) {
  const ss = window.speechSynthesis;
  const voices = (ss && ss.getVoices && ss.getVoices()) || [];
  const want = lang.toLowerCase();
  const base = want.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase().replace('_', '-') === want) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ||
    null
  );
}

export default function useReadAloud() {
  const [reading, setReading] = useState(false);
  const readingRef = useRef(false);
  const session = useRef(0); // a new start / stop invalidates the running one

  const set = useCallback((on) => {
    readingRef.current = on;
    setReading(on);
  }, []);

  const stop = useCallback(() => {
    session.current++;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    set(false);
  }, [set]);

  const speakChunks = useCallback(
    (chunks, mine) => {
      const ss = window.speechSynthesis;
      let i = 0;
      let failed = 0;
      const next = () => {
        if (mine !== session.current) return;
        if (i >= chunks.length) return set(false);
        const { text, lang } = chunks[i++];
        const u = new SpeechSynthesisUtterance(text);
        u.lang = lang;
        const v = pickVoice(lang);
        if (v) u.voice = v;
        u.rate = 0.95;
        u.onend = next;
        u.onerror = (e) => {
          if (mine !== session.current) return;
          // 'canceled' / 'interrupted' mean we stopped it ourselves; anything else: skip that sentence
          if (e && (e.error === 'canceled' || e.error === 'interrupted')) return;
          if (++failed > 3 && failed > chunks.length / 2) return set(false);
          next();
        };
        ss.speak(u);
      };
      next();
    },
    [set]
  );

  const toggle = useCallback(
    (getSpeech) => {
      const ss = window.speechSynthesis;
      if (!ss) return;
      if (readingRef.current || ss.speaking || ss.pending) {
        stop();
        return;
      }
      const mine = ++session.current;
      set(true);
      Promise.resolve()
        .then(getSpeech)
        .then((speech) => {
          if (mine !== session.current) return;
          const segments = speech.segments || [{ text: speech.text, lang: speech.lang }];
          const chunks = segments.flatMap((sg) => chunkText(sg.text).map((text) => ({ text, lang: sg.lang })));
          if (!chunks.length) return set(false);
          ss.cancel();
          // voices load late in some browsers; give them a moment on the first press
          if (!ss.getVoices().length) {
            const go = () => mine === session.current && speakChunks(chunks, mine);
            let started = false;
            const once = () => {
              if (started) return;
              started = true;
              ss.removeEventListener && ss.removeEventListener('voiceschanged', once);
              go();
            };
            ss.addEventListener && ss.addEventListener('voiceschanged', once);
            setTimeout(once, 400);
          } else {
            speakChunks(chunks, mine);
          }
        })
        .catch(() => mine === session.current && set(false));
    },
    [set, stop, speakChunks]
  );

  // never keep talking after the page is gone
  useEffect(() => stop, [stop]);

  return { reading, toggle, stop };
}
