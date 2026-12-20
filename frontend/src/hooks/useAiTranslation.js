/*
 * useAiTranslation - Hindi for the text the AI wrote.
 *
 *   const { tx, translating, failed, retry } = useAiTranslation(lang, { analysis, plan, prices });
 *   <p>{tx(analysis.overall_assessment)}</p>
 *
 * tx(english) returns the Hindi text when the page is in हिंदी and the
 * translation has arrived, otherwise the English text unchanged. Translations
 * are asked for from the backend (POST /api/translate) once per sentence and
 * remembered, so switching language back and forth costs nothing.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { repairApi } from '../api/repairApi';
import { collectAiTexts } from '../lib/aiText';

const memory = new Map(); // english -> hindi, kept while the site is open

export default function useAiTranslation(lang, source) {
  const [, bump] = useState(0);
  const [translating, setTranslating] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const inflight = useRef(new Set());
  const waiters = useRef([]); // promises waiting for a translation to finish

  const texts = useMemo(
    () => collectAiTexts(source),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source && source.analysis, source && source.plan, source && source.prices]
  );

  useEffect(() => {
    if (lang !== 'hi') return undefined;
    const todo = texts.filter((s) => !memory.has(s) && !inflight.current.has(s));
    if (!todo.length) return undefined;
    todo.forEach((s) => inflight.current.add(s));
    setTranslating(true);
    setFailed(false);
    let alive = true;
    repairApi.translate(todo).then(
      (r) => {
        todo.forEach((s, i) => {
          inflight.current.delete(s);
          if (r.texts && typeof r.texts[i] === 'string' && r.texts[i].trim()) memory.set(s, r.texts[i]);
        });
        if (!alive) return;
        setTranslating(inflight.current.size > 0);
        bump((n) => n + 1);
        waiters.current.splice(0).forEach((w) => w());
      },
      () => {
        todo.forEach((s) => inflight.current.delete(s));
        if (!alive) return;
        setTranslating(inflight.current.size > 0);
        setFailed(true);
        waiters.current.splice(0).forEach((w) => w());
      }
    );
    return () => {
      alive = false;
    };
  }, [lang, texts, attempt]);

  const tx = useCallback((s) => (lang === 'hi' && typeof s === 'string' && memory.has(s) ? memory.get(s) : s), [lang]);

  /** Resolves when nothing is being translated any more (used before reading aloud). */
  const whenReady = useCallback(
    () => (inflight.current.size ? new Promise((res) => waiters.current.push(res)) : Promise.resolve()),
    []
  );

  /** true when a Hindi version of this sentence is available */
  const has = useCallback((s) => memory.has(s), []);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  return { tx, has, translating, failed, retry, whenReady };
}
