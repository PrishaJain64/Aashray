/*
 * Past history (route "/history"): every photo the signed-in person has analysed,
 * newest first. A card shows the photo (loaded from S3 through the backend) and a
 * short summary; clicking it opens the full details at /history/:id.
 */
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import usePageStyles from '../hooks/usePageStyles';
import usePageMeta from '../hooks/usePageMeta';
import HistoryHeader from '../components/HistoryHeader';
import { historyApi } from '../api/historyApi';
import { UI } from '../lib/repairData';
import { when } from '../lib/historyFormat';

import mainCss from '../../static/css/main.css?inline';
import profileCss from '../styles/profile.css?inline';
import historyCss from '../styles/history.css?inline';

const TEXT = {
  en: {
    title: 'Past history',
    intro: 'Photos you have analysed, newest first. Open one to see everything Aashray found.',
    loading: 'Loading your history…',
    error: 'Could not load your history. Please try again.',
    retry: 'Try again',
    emptyTitle: 'No photos yet',
    emptyBody: 'When you analyse a photo of your home it is saved here, so you can come back to the damage, repair options and costs later.',
    start: 'Analyse a photo',
    problems: (n) => (n === 1 ? '1 problem found' : `${n} problems found`),
    none: 'No damage found',
    open: 'Open',
    photoAlt: 'Photo analysed on',
  },
  hi: {
    title: 'पिछला इतिहास',
    intro: 'आपकी जाँची हुई तस्वीरें, सबसे नई पहले। पूरी जानकारी देखने के लिए किसी पर क्लिक करें।',
    loading: 'आपका इतिहास लोड हो रहा है…',
    error: 'इतिहास लोड नहीं हो सका। कृपया फिर कोशिश करें।',
    retry: 'फिर कोशिश करें',
    emptyTitle: 'अभी कोई तस्वीर नहीं',
    emptyBody: 'अपने घर की तस्वीर जाँचने पर वह यहाँ सेव हो जाती है, ताकि आप बाद में नुकसान, मरम्मत के विकल्प और खर्च देख सकें।',
    start: 'तस्वीर जाँचें',
    problems: (n) => `${n} समस्या मिली`,
    none: 'कोई नुकसान नहीं मिला',
    open: 'खोलें',
    photoAlt: 'इस दिन जाँची गई तस्वीर',
  },
};

export default function HistoryPage() {
  const styled = usePageStyles(mainCss, profileCss, historyCss);
  const { user, ready } = useAuth();
  const { lang, idx } = useLang();
  const t = TEXT[lang];
  usePageMeta(t.title + ' – Aashray');

  const [state, setState] = useState({ status: 'loading', items: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    setState({ status: 'loading', items: [] });
    historyApi.list().then(
      (d) => alive && setState({ status: 'ok', items: d.items || [] }),
      () => alive && setState({ status: 'error', items: [] })
    );
    return () => {
      alive = false;
    };
  }, [user, attempt]);

  if (!styled) return null;
  if (ready && !user) return <Navigate to={'/login?next=' + encodeURIComponent('/history')} replace />;

  const { status, items } = state;

  return (
    <>
      <HistoryHeader />
      <main className="wrap hx">
        <section>
          <h1 className="hx-title">{t.title}</h1>
          <p className="hx-intro">{t.intro}</p>
        </section>

        {(!ready || status === 'loading') && <p className="hx-note" role="status">{t.loading}</p>}

        {ready && status === 'error' && (
          <div className="card hx-note" role="alert">
            <p>{t.error}</p>
            <button type="button" className="hx-btn" onClick={() => setAttempt((a) => a + 1)}>{t.retry}</button>
          </div>
        )}

        {ready && status === 'ok' && items.length === 0 && (
          <div className="card hx-empty">
            <h2>{t.emptyTitle}</h2>
            <p>{t.emptyBody}</p>
            <Link className="hx-btn" to="/app">{t.start}</Link>
          </div>
        )}

        {ready && status === 'ok' && items.length > 0 && (
          <ul className="hx-grid">
            {items.map((it) => {
              const house = UI.htype[it.housing_type];
              return (
                <li key={it.id}>
                  <Link className="hx-card" to={'/history/' + encodeURIComponent(it.id)}>
                    <img
                      className="hx-thumb"
                      src={historyApi.imageUrl(it.id)}
                      alt={t.photoAlt + ' ' + when(it.created_at, lang)}
                      loading="lazy"
                    />
                    <span className="hx-body">
                      <span className="hx-date">{when(it.created_at, lang)}</span>
                      <b className="hx-house">{house ? house[idx] : it.housing_type}</b>
                      <span className="hx-count">
                        {it.problem_count ? t.problems(it.problem_count) : t.none}
                        {it.top_severity && <span className={'sev ' + it.top_severity}>{UI.sev[it.top_severity][idx]}</span>}
                      </span>
                      {it.problems.length > 0 && <span className="hx-list">{it.problems.join(' · ')}</span>}
                      <span className="hx-open">{t.open} →</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
