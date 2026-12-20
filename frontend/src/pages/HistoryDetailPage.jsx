/*
 * One past analysis in full (route "/history/:id"): the photo with the damaged
 * areas marked, the assessment, every problem, and for each problem the repair
 * options with materials, costs, steps and safety notes - all read back from the
 * saved history (DynamoDB for the details, S3 for the photo).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import usePageStyles from '../hooks/usePageStyles';
import usePageMeta from '../hooks/usePageMeta';
import useAiTranslation from '../hooks/useAiTranslation';
import HistoryHeader from '../components/HistoryHeader';
import { historyApi } from '../api/historyApi';
import { UI } from '../lib/repairData';
import { money, moneyRange, when } from '../lib/historyFormat';

import mainCss from '../../static/css/main.css?inline';
import profileCss from '../styles/profile.css?inline';
import historyCss from '../styles/history.css?inline';

const TEXT = {
  en: {
    back: '← Past history',
    loading: 'Loading…',
    missing: 'This entry was not found. It may have been deleted.',
    error: 'Could not load this entry. Please try again.',
    retry: 'Try again',
    saved: 'Analysed on',
    assessment: 'Overall assessment',
    inspect: 'A professional inspection is recommended for this home.',
    warnings: 'Safety warnings',
    unknowns: 'What could not be told from the photo',
    problems: 'Problems found',
    noProblems: 'No damage was found in this photo.',
    location: 'Where',
    confidence: 'confidence',
    consequences: 'If left unrepaired',
    plans: 'Repair plans',
    notRun: 'Repair options were not generated for this photo.',
    reason: 'Why',
    safetyNow: 'Do now, for safety',
    professional: 'Needs a professional',
    approach: 'Approach',
    materials: 'Materials and cost',
    material: 'Material',
    qty: 'Quantity',
    cost: 'Cost',
    notPriced: 'price not found',
    mismatch: 'Check the unit with the shop',
    total: 'Estimated total',
    partial: (n) => `${n} item(s) have no price and are not in this total.`,
    steps: 'Steps',
    precautions: 'Safety precautions',
    limits: 'Limitations',
    prices: 'Price research',
    sources: 'Sources',
    overallSafety: 'Overall safety note',
    del: 'Delete this entry',
    deleting: 'Deleting…',
    confirm: 'Delete this photo and its analysis permanently?',
    delFail: 'Could not delete. Please try again.',
    again: 'Analyse another photo',
    afford: { very_low_cost: 'Very low cost', low_cost: 'Low cost', moderate_cost: 'Moderate cost' },
    diff: { easy: 'Easy', moderate: 'Moderate', professional: 'Professional' },
    photoAlt: 'The photo you analysed',
    trWait: 'Translating the AI-written details into Hindi…',
    trFail: 'The AI-written details could not be translated, so they are shown in English.',
    trRetry: 'Try again',
  },
  hi: {
    back: '← पिछला इतिहास',
    loading: 'लोड हो रहा है…',
    missing: 'यह प्रविष्टि नहीं मिली। शायद हटा दी गई है।',
    error: 'यह प्रविष्टि लोड नहीं हो सकी। कृपया फिर कोशिश करें।',
    retry: 'फिर कोशिश करें',
    saved: 'जाँच की तारीख',
    assessment: 'कुल मूल्यांकन',
    inspect: 'इस घर के लिए किसी विशेषज्ञ से जाँच कराना अच्छा रहेगा।',
    warnings: 'सुरक्षा चेतावनियाँ',
    unknowns: 'तस्वीर से जो पता नहीं चल सका',
    problems: 'मिली समस्याएँ',
    noProblems: 'इस तस्वीर में कोई नुकसान नहीं मिला।',
    location: 'कहाँ',
    confidence: 'भरोसा',
    consequences: 'मरम्मत न करने पर',
    plans: 'मरम्मत की योजनाएँ',
    notRun: 'इस तस्वीर के लिए मरम्मत के विकल्प नहीं बने।',
    reason: 'कारण',
    safetyNow: 'सुरक्षा के लिए अभी करें',
    professional: 'विशेषज्ञ की ज़रूरत है',
    approach: 'तरीका',
    materials: 'सामग्री और खर्च',
    material: 'सामग्री',
    qty: 'मात्रा',
    cost: 'खर्च',
    notPriced: 'कीमत नहीं मिली',
    mismatch: 'दुकान से इकाई जाँच लें',
    total: 'अनुमानित कुल',
    partial: (n) => `${n} सामान की कीमत नहीं मिली, वह इस कुल में नहीं है।`,
    steps: 'चरण',
    precautions: 'सुरक्षा सावधानियाँ',
    limits: 'सीमाएँ',
    prices: 'कीमतों की जाँच',
    sources: 'स्रोत',
    overallSafety: 'कुल सुरक्षा सूचना',
    del: 'यह प्रविष्टि हटाएँ',
    deleting: 'हटाया जा रहा है…',
    confirm: 'यह तस्वीर और उसका विश्लेषण हमेशा के लिए हटाएँ?',
    delFail: 'हटाया नहीं जा सका। कृपया फिर कोशिश करें।',
    again: 'दूसरी तस्वीर जाँचें',
    afford: { very_low_cost: 'बहुत कम खर्च', low_cost: 'कम खर्च', moderate_cost: 'मध्यम खर्च' },
    diff: { easy: 'आसान', moderate: 'मध्यम', professional: 'विशेषज्ञ' },
    photoAlt: 'आपकी जाँची गई तस्वीर',
    trWait: 'AI द्वारा लिखा विवरण हिंदी में बदला जा रहा है…',
    trFail: 'AI द्वारा लिखा विवरण हिंदी में नहीं बदल सका, इसलिए अंग्रेज़ी में दिखाया गया है।',
    trRetry: 'फिर कोशिश करें',
  },
};

const List = ({ items, tx }) =>
  items && items.length ? (
    <ul className="hx-bul">
      {items.map((x, i) => (
        <li key={i}>{tx ? tx(x) : x}</li>
      ))}
    </ul>
  ) : null;

/* the photo with a numbered box over every damaged area */
function PhotoBox({ src, damage, alt, tx }) {
  const imgRef = useRef(null);
  const boxRef = useRef(null);
  const [geo, setGeo] = useState(null);

  const measure = useCallback(() => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth) return setGeo(null);
    const W = img.clientWidth;
    const H = img.clientHeight;
    const r = img.naturalWidth / img.naturalHeight;
    let w = W;
    let h = W / r;
    if (h > H) {
      h = H;
      w = H * r;
    }
    setGeo({ ox: (W - w) / 2, oy: (H - h) / 2, w, h });
  }, []);

  useEffect(() => {
    const ro = new ResizeObserver(measure);
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [measure]);

  return (
    <div className="pbox own" ref={boxRef}>
      <img id="photo" ref={imgRef} src={src} alt={alt} onLoad={measure} />
      <div id="regions">
        {geo &&
          damage.map((d, i) => {
            const g = d.location && d.location.image_region;
            if (!g) return null;
            return (
              <div
                key={i}
                className="region"
                title={tx(d.problem)}
                style={{
                  left: geo.ox + g.x_min * geo.w,
                  top: geo.oy + g.y_min * geo.h,
                  width: (g.x_max - g.x_min) * geo.w,
                  height: (g.y_max - g.y_min) * geo.h,
                }}
              >
                <b>{i + 1}</b>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function Option({ option, cost, t, idx, open, tx }) {
  const lines = (cost && cost.lines) || [];
  return (
    <details className="hx-opt" open={open}>
      <summary>
        <span>{tx(option.title)}</span>
        <span className="hx-tag">{t.afford[option.affordability] || option.affordability}</span>
        <span className="hx-tag">{t.diff[option.difficulty] || option.difficulty}</span>
        {option.requires_professional && <span className="hx-tag">{t.professional}</span>}
      </summary>
      <div className="hx-optbody">
        <p>{tx(option.approach)}</p>

        {option.materials.length > 0 && (
          <>
            <h3>{t.materials}</h3>
            <div className="hx-tablewrap">
              <table>
                <thead>
                  <tr>
                    <td><b>{t.material}</b></td>
                    <td><b>{t.qty}</b></td>
                    <td><b>{t.cost}</b></td>
                  </tr>
                </thead>
                <tbody>
                  {option.materials.map((m, i) => {
                    const l = lines[i];
                    return (
                      <tr key={i}>
                        <td>
                          {tx(m.name)}
                          <br />
                          <span className="hx-muted">{tx(m.purpose)}</span>
                        </td>
                        <td>{tx(m.quantity_estimate)}</td>
                        <td>
                          {l && l.priced ? moneyRange(l.totMin, l.totMax) : <span className="hx-muted">{t.notPriced}</span>}
                          {l && l.mismatch && (
                            <>
                              <br />
                              <span className="hx-warn">{t.mismatch}</span>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {cost && cost.totMin != null && (
              <>
                <div className="hx-tot">
                  <span>{t.total}</span>
                  <span>{moneyRange(cost.totMin, cost.totMax)}</span>
                </div>
                {cost.missing > 0 && <p className="hx-muted">{t.partial(cost.missing)}</p>}
              </>
            )}
          </>
        )}

        {option.steps.length > 0 && (
          <>
            <h3>{t.steps}</h3>
            <ol className="hx-ol">
              {option.steps.map((s, i) => (
                <li key={i}>{tx(s)}</li>
              ))}
            </ol>
          </>
        )}
        {option.safety_precautions.length > 0 && (
          <>
            <h3>{t.precautions}</h3>
            <List items={option.safety_precautions} tx={tx} />
          </>
        )}
        {option.limitations.length > 0 && (
          <>
            <h3>{t.limits}</h3>
            <List items={option.limitations} tx={tx} />
          </>
        )}
      </div>
    </details>
  );
}

export default function HistoryDetailPage() {
  const styled = usePageStyles(mainCss, profileCss, historyCss);
  const { id } = useParams();
  const { user, ready } = useAuth();
  const { lang, idx } = useLang();
  const navigate = useNavigate();
  const t = TEXT[lang];
  usePageMeta('Aashray – ' + t.back.replace('← ', ''));

  const [state, setState] = useState({ status: 'loading', item: null });
  const det = state.item && state.item.details;
  const { tx, translating, failed: trFailed, retry: retryTr } = useAiTranslation(lang, {
    analysis: det && det.analysis,
    plan: det && det.plan,
    prices: det && det.prices,
  });
  const [attempt, setAttempt] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [delError, setDelError] = useState(false);

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    setState({ status: 'loading', item: null });
    historyApi.get(id).then(
      (d) => alive && setState({ status: 'ok', item: d.item }),
      (e) => alive && setState({ status: e && e.status === 404 ? 'missing' : 'error', item: null })
    );
    return () => {
      alive = false;
    };
  }, [user, id, attempt]);

  async function onDelete() {
    if (!window.confirm(t.confirm)) return;
    setDeleting(true);
    setDelError(false);
    try {
      await historyApi.remove(id);
      navigate('/history', { replace: true });
    } catch (e) {
      setDelError(true);
      setDeleting(false);
    }
  }

  if (!styled) return null;
  if (ready && !user) return <Navigate to={'/login?next=' + encodeURIComponent('/history/' + id)} replace />;

  const back = <Link className="hx-back" to="/history">{t.back}</Link>;
  const { status, item } = state;

  let body;
  if (!ready || status === 'loading') {
    body = <p className="hx-note" role="status">{t.loading}</p>;
  } else if (status === 'missing' || status === 'error') {
    body = (
      <div className="card hx-note" role="alert">
        <p>{status === 'missing' ? t.missing : t.error}</p>
        {status === 'error' && <button type="button" className="hx-btn" onClick={() => setAttempt((a) => a + 1)}>{t.retry}</button>}
      </div>
    );
  } else {
    const { analysis: A, plan, prices, costs } = item.details;
    const damage = (A && A.damage) || [];
    const plans = (plan && plan.plans) || [];
    const sources = ((prices && prices.sources) || []).filter((s) => s && s.url);
    const research = prices && prices.research;
    const house = A && UI.htype[A.housing_type];
    const sev = (s) => (s && UI.sev[s] ? <span className={'sev ' + s}>{UI.sev[s][idx]}</span> : null);

    body = (
      <>
        <section className="card hx-top">
          <PhotoBox src={historyApi.imageUrl(item.id)} damage={damage} alt={t.photoAlt} tx={tx} />
          <div>
            <h1>{house ? house[idx] : A ? A.housing_type : ''}</h1>
            <p className="hx-meta">{t.saved} {when(item.created_at, lang)}</p>
            {A && A.professional_inspection_required && <p className="hx-flag">{t.inspect}</p>}
            {A && A.overall_assessment && (
              <>
                <h3>{t.assessment}</h3>
                <p>{tx(A.overall_assessment)}</p>
              </>
            )}
            {A && A.safety_warnings.length > 0 && (
              <>
                <h3>{t.warnings}</h3>
                <List items={A.safety_warnings} tx={tx} />
              </>
            )}
            {A && A.unknowns.length > 0 && (
              <>
                <h3>{t.unknowns}</h3>
                <List items={A.unknowns} tx={tx} />
              </>
            )}
            <div className="hx-actions">
              <Link className="hx-btn" to="/app">{t.again}</Link>
              <button type="button" className="hx-btn danger" onClick={onDelete} disabled={deleting}>
                {deleting ? t.deleting : t.del}
              </button>
            </div>
            {delError && <p className="hx-warn" role="alert">{t.delFail}</p>}
          </div>
        </section>

        <section className="card">
          <h2>{t.problems}</h2>
          {damage.length === 0 && <p>{t.noProblems}</p>}
          {damage.map((d, i) => (
            <div className="hx-dmg" key={i}>
              <h3>
                <span className="hx-num">{i + 1}</span>
                {tx(d.problem)}
                {sev(d.severity)}
              </h3>
              <p>{tx(d.description)}</p>
              {d.location && (
                <p className="hx-muted">
                  <b>{t.location}:</b> {tx(d.location.visible_component)}
                  {d.location.description ? ' – ' + tx(d.location.description) : ''}
                  {typeof d.location.confidence === 'number' && ` (${Math.round(d.location.confidence * 100)}% ${t.confidence})`}
                </p>
              )}
              {d.consequences.length > 0 && (
                <>
                  <b>{t.consequences}</b>
                  <List items={d.consequences} tx={tx} />
                </>
              )}
            </div>
          ))}
        </section>

        {damage.length > 0 && (
          <section className="card">
            <h2>{t.plans}</h2>
            {plans.length === 0 && <p>{t.notRun}</p>}
            {plans.map((p, i) => (
              <div className="hx-dmg" key={i}>
                <h3>
                  {tx(p.problem)}
                  {sev(p.severity)}
                </h3>
                {p.reason && (
                  <p>
                    <b>{t.reason}:</b> {tx(p.reason)}
                  </p>
                )}
                {p.professional_help_required && <p className="hx-flag">{t.professional}</p>}
                {p.safety_actions.length > 0 && (
                  <>
                    <b>{t.safetyNow}</b>
                    <List items={p.safety_actions} tx={tx} />
                  </>
                )}
                {p.repair_options.map((o, j) => (
                  <Option key={j} option={o} cost={costs && costs[i + '.' + j]} t={t} idx={idx} open={j === 0} tx={tx} />
                ))}
              </div>
            ))}
            {plan && plan.overall_safety_note && (
              <>
                <h3>{t.overallSafety}</h3>
                <p>{tx(plan.overall_safety_note)}</p>
              </>
            )}
          </section>
        )}

        {research && (research.research_notes || sources.length > 0) && (
          <section className="card">
            <h2>{t.prices}</h2>
            {research.location && <p className="hx-muted">{research.location}</p>}
            {research.research_notes && <p>{tx(research.research_notes)}</p>}
            {sources.length > 0 && (
              <>
                <h3>{t.sources}</h3>
                <ul className="hx-bul hx-src">
                  {sources.map((s, i) => (
                    <li key={i}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || s.url}</a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </>
    );
  }

  return (
    <>
      <HistoryHeader />
      <main className="wrap hx">
        {back}
        {lang === 'hi' && translating && <p className="hx-note" role="status">{t.trWait}</p>}
        {lang === 'hi' && !translating && trFailed && (
          <p className="hx-note" role="status">
            {t.trFail}{' '}
            <button type="button" className="hx-btn" onClick={retryTr}>{t.trRetry}</button>
          </p>
        )}
        {body}
      </main>
    </>
  );
}
