/*
 * Repair guide (route "/app"): upload a photo, see the damage, compare repair
 * options and costs in rupees, rotate a 3D model of the damaged and repaired
 * home, and follow the steps. English and हिंदी.
 *   /app?house=tin|plastic|mud    start with that house type
 *   /app?analyse=1                analyse the photo chosen on the home page
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import usePageStyles from '../hooks/usePageStyles';
import usePageMeta from '../hooks/usePageMeta';
import useReadAloud from '../hooks/useReadAloud';
import useAiTranslation from '../hooks/useAiTranslation';
import useRepairFlow from '../hooks/useRepairFlow';
import ProfileMenu from '../components/ProfileMenu';
import HouseViewer from '../components/HouseViewer';
import { DATA, UI, HOUSE_OF } from '../lib/repairData';
import { take as takePhoto } from '../lib/photoStore';

import mainCss from '../../static/css/main.css?inline';
import profileCss from '../styles/profile.css?inline';

const HOUSES = ['tin', 'plastic', 'mud'];
const DESCRIPTION =
  'A home repair guide for tin-sheet, plastic-sheet and mud houses. Upload a photo to find the damage, compare repair options and costs in rupees, rotate a 3D model of the damaged and repaired home, and follow the steps. English and Hindi.';

const money = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const range = (a, b) => (a == null || b == null ? '—' : Math.round(a) === Math.round(b) ? money(a) : money(a) + ' – ' + money(b));

const SpeakIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M4 9h4l5-4v14l-5-4H4zM16 9q2 3 0 6M19 6q4 6 0 12" />
  </svg>
);

function List({ title, items }) {
  if (!items || !items.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul>
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </>
  );
}

/* the person's photo with a numbered box over every damaged area the AI found */
function PhotoBox({ photo, live, prob, alt, tx }) {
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

  const P = live && live.problems[prob];
  return (
    <div id="pbox" className="pbox own" ref={boxRef}>
      <img id="photo" ref={imgRef} src={photo.url} alt={alt} onLoad={measure} />
      <div id="regions" aria-hidden="false">
        {live &&
          geo &&
          live.analysis.damage.map((d, i) => {
            const g = d.location && d.location.image_region;
            if (!g) return null;
            const n = live.problems.findIndex((p) => p.dmg === i);
            return (
              <div
                key={i}
                className={'region' + (P && P.dmg === i ? ' sel' : '')}
                title={tx(d.problem)}
                style={{
                  left: geo.ox + g.x_min * geo.w,
                  top: geo.oy + g.y_min * geo.h,
                  width: (g.x_max - g.x_min) * geo.w,
                  height: (g.y_max - g.y_min) * geo.h,
                }}
              >
                <b>{(n < 0 ? i : n) + 1}</b>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function Steps({ steps, done, onToggle }) {
  return (
    <ol id="steps">
      {steps.map((s, i) => (
        <li key={i} className={done.has(i) ? 'done' : ''}>
          <button type="button" aria-pressed={done.has(i)} onClick={() => onToggle(i)}>
            <i>{done.has(i) ? '✓' : i + 1}</i>
            <span>{s}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export default function RepairPage() {
  const ready = usePageStyles(mainCss, profileCss);
  const { idx, setLang } = useLang();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const t = useCallback((p) => (Array.isArray(p) ? p[idx] : p), [idx]);
  usePageMeta('Aashray home repair', DESCRIPTION);

  const f = useRepairFlow(DATA[params.get('house')] ? params.get('house') : 'tin');
  const { house, opt, prob, repaired, done, photo, busy, stages, showStages, msg, cache, live, loc } = f;
  const { reading, toggle: toggleReading } = useReadAloud();
  const lang = idx ? 'hi' : 'en';
  const { tx, has, translating, failed: trFailed, retry: retryTr, whenReady } = useAiTranslation(lang, {
    analysis: cache.analysis,
    plan: cache.plan,
    prices: cache.prices,
  });
  const compareRef = useRef(null);
  const fileRef = useRef(null);

  /* A photo chosen on the home page is waiting in the photo store: take it and analyse it (once). */
  const handoffDone = useRef(false);
  const wantsAnalyse = params.get('analyse');
  useEffect(() => {
    if (!wantsAnalyse || handoffDone.current) return;
    handoffDone.current = true;
    navigate('/app', { replace: true }); // the address no longer asks for it again
    takePhoto().then(
      (file) => {
        if (file && f.choosePhoto(file)) f.analyse(file);
        else f.setMsg({ key: 'needPhoto', info: true });
      },
      () => f.setMsg({ key: 'needPhoto', info: true })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsAnalyse]);

  /* when the analysis arrives, bring the comparison into view (once per photo) */
  useEffect(() => {
    if (cache.analysis && !f.scrolledRef.current) {
      f.scrolledRef.current = true;
      if (compareRef.current) compareRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [cache.analysis, f.scrolledRef]);

  /* ---------- derived values ---------- */
  const liveGeometry = (() => {
    const g = live && live.geometry;
    return g && g.house_type === house && g.modifications && g.modifications.length ? g : null;
  })();
  const P = live && live.problems[prob];
  const sev = (s) => (s ? <span className={'sev ' + s}>{t(UI.sev[s]) || s}</span> : null);
  const msgText = (m) => {
    if (!m) return '';
    if (m.raw) return m.raw;
    return t(UI[m.key]) + (m.detail ? ': ' + m.detail : '');
  };

  /* the note under the comparison */
  let note;
  if (!live) note = t(photo ? UI.own : UI.sample);
  else {
    const A = live.analysis;
    const ht = UI.htype[A.housing_type];
    note = (ht ? t(ht) + '. ' : '') + t(UI.liveNote);
    if (!HOUSE_OF[A.housing_type]) note += ' ' + t(UI.geoType);
    else if (cache.geometryError) note += ' ' + t(UI.geoFail);
    else if (liveGeometry) note += ' ' + t(UI.geoOk);
    else if (cache.geometry) note += ' ' + t(UI.geoNone);
    else if (stages.model === 'active') note += ' ' + t(UI.geoWait);
  }

  /* ---------- read aloud: the whole guide, in the page language ---------- */
  const spoken = (n) => Math.round(n).toLocaleString('en-IN');
  const spokenRange = (lo, hi) =>
    lo == null || hi == null
      ? ''
      : Math.round(lo) === Math.round(hi)
      ? spoken(lo) + ' ' + t(UI.rupees)
      : spoken(lo) + ' ' + t(UI.to) + ' ' + spoken(hi) + ' ' + t(UI.rupees);

  const buildSpeech = () => {
    const UIL = idx ? 'hi-IN' : 'en-IN';
    const seg = [];
    const say = (text) => text && seg.push({ text: String(text), lang: UIL }); // built-in, translated text
    const ai = (text) => text && seg.push({ text: tx(text), lang: idx && !has(text) ? 'en-IN' : UIL }); // AI text
    const aiList = (arr) => (arr || []).forEach(ai);

    if (!live) {
      const d = DATA[house];
      const o = d.opts[Math.min(opt, d.opts.length - 1)];
      const mc = o.items.reduce((sum, i) => sum + i[2], 0);
      say(t(d.problem) + '.');
      say(t(o.name) + '. ' + t(o.sub) + '.');
      say(t(UI.mats) + ':');
      o.items.forEach((i) => say(t(i[0]) + ', ' + t(i[1]) + ', ' + i[2] + ' ' + t(UI.rupees) + '.'));
      say(t(UI.mc) + ' ' + mc + ' ' + t(UI.rupees) + '. ' + t(UI.tc) + ' ' + o.extra + ' ' + t(UI.rupees) + '.');
      say(t(UI.tot) + ' ' + (mc + o.extra) + ' ' + t(UI.rupees) + '.');
      if (house === 'tin') say(t(UI.safe));
      say(t(UI.proc) + ':');
      d.steps.forEach((st, i) => say((i + 1) + '. ' + t(st) + '.'));
      return seg;
    }

    const Aa = live.analysis;
    const ht = UI.htype[Aa.housing_type];
    if (ht) say(t(ht) + '.');
    say(t(UI.assess) + '.');
    ai(Aa.overall_assessment);
    if (Aa.professional_inspection_required) say(t(UI.proFlag));
    if (Aa.safety_warnings && Aa.safety_warnings.length) {
      say(t(UI.warns) + ':');
      aiList(Aa.safety_warnings);
    }
    if (Aa.unknowns && Aa.unknowns.length) {
      say(t(UI.unknown) + ':');
      aiList(Aa.unknowns);
    }
    if (!live.problems.length || !Aa.damage.length) say(t(UI.noDamage));

    live.problems.forEach((p, i) => {
      say(t(UI.problemW) + ' ' + (i + 1) + '.');
      ai(p.title);
      if (p.severity) say(t(UI.sevW) + ': ' + (t(UI.sev[p.severity]) || p.severity) + '.');
      const pl = p.plan;
      if (!pl) return;
      if (pl.professional_help_required || !pl.repair_options.length) {
        say(t(UI.needPro) + '.');
        ai(pl.reason);
        if (pl.safety_actions && pl.safety_actions.length) {
          say(t(UI.safeNow) + ':');
          aiList(pl.safety_actions);
        }
        if (!pl.repair_options.length) say(t(UI.noDiy));
      }
      pl.repair_options.forEach((o, j) => {
        say(t(UI.optionW) + ' ' + (j + 1) + '.');
        ai(o.title);
        say((t(UI.aff[o.affordability]) || '') + '. ' + (t(UI.diff[o.difficulty]) || '') + '.');
        ai(o.approach);
        const c = cache.costs && cache.costs[i + '.' + j];
        if (o.materials.length) {
          say(t(UI.mats) + ':');
          o.materials.forEach((m, k) => {
            ai(m.name);
            ai(m.quantity_estimate);
            const l = c && c.lines && c.lines[k];
            if (l && l.priced && l.totMin != null) say(spokenRange(l.totMin, l.totMax) + '.');
          });
          if (c && c.totMin != null) say(t(UI.tot) + ' ' + spokenRange(c.totMin, c.totMax) + '.');
        }
        if (o.safety_precautions && o.safety_precautions.length) {
          say(t(UI.cautions) + ':');
          aiList(o.safety_precautions);
        }
        if (o.steps.length) {
          say(t(UI.proc) + ':');
          o.steps.forEach((st, k) => {
            say((k + 1) + '.');
            ai(st);
          });
        }
        if (o.requires_professional) say(t(UI.needPro) + '.');
        if (o.limitations && o.limitations.length) {
          say(t(UI.limits) + ':');
          aiList(o.limitations);
        }
      });
    });

    if (cache.plan && cache.plan.overall_safety_note) {
      say(t(UI.overallSafe) + ':');
      ai(cache.plan.overall_safety_note);
    }
    if (cache.prices) say(t(cache.prices.price_type === 'grounded_research' ? UI.priceWeb : UI.priceEst) + ' ' + t(UI.costNote));
    const rn = cache.prices && cache.prices.research && cache.prices.research.research_notes;
    if (rn) ai(rn);
    say(t(UI.aboutRead));
    return seg;
  };

  const speak = () =>
    toggleReading(async () => {
      // when reading Hindi, let a translation that is still running finish first (at most 20 s)
      if (idx && translating) await Promise.race([whenReady(), new Promise((r) => setTimeout(r, 20000))]);
      return { segments: buildSpeech() };
    });

  if (!ready) return null;

  /* ---------- the guide: built-in sample, or the live result ---------- */
  let guide;
  if (!live) {
    const d = DATA[house];
    const o = d.opts[Math.min(opt, d.opts.length - 1)];
    const total = (x) => x.items.reduce((s, i) => s + i[2], x.extra);
    const mc = o.items.reduce((s, i) => s + i[2], 0);
    guide = (
      <>
        <section id="diy">
          <h2>{t(UI.pick)}</h2>
          <div className="opts" id="opts">
            {d.opts.map((x, i) => (
              <button key={i} type="button" className="opt" aria-pressed={i === opt} onClick={() => f.chooseOpt(i, false)}>
                <i></i>
                <span>
                  <b>
                    {t(x.name)} • ₹{total(x)}
                  </b>
                  <small>{t(x.sub)}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
        <div className="two" id="costs">
          <section className="card">
            <h2>{t(UI.mats)}</h2>
            <table>
              <tbody id="rows">
                {o.items.map((i, k) => (
                  <tr key={k}>
                    <td>{t(i[0])}</td>
                    <td>{t(i[1])}</td>
                    <td>₹{i[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="card">
            <h2>{t(UI.budget)}</h2>
            <dl>
              <dt>{t(UI.mc)}</dt>
              <dd id="mc">₹{mc}</dd>
              <dt>{t(UI.tc)}</dt>
              <dd id="tc">₹{o.extra}</dd>
              <dt className="tot">{t(UI.tot)}</dt>
              <dd className="tot" id="tot">₹{total(o)}</dd>
            </dl>
            <p className="muted" id="priceNote"></p>
          </section>
        </div>
        <section className="card" id="procCard">
          <h2>{t(UI.proc)}</h2>
          {house === 'tin' && <p id="safe">{t(UI.safe)}</p>}
          <Steps steps={d.steps.map(t)} done={done} onToggle={f.toggleStep} />
        </section>
      </>
    );
  } else if (!P || !P.plan) {
    guide = (
      <section id="diy">
        <h2>{t(UI.pick)}</h2>
        {live.problems.length > 1 && (
          <div className="probs" id="probs">
            {live.problems.map((p, i) => (
              <button key={i} type="button" className="prob" aria-pressed={i === prob} onClick={() => f.chooseProb(i)}>
                {i + 1}. {tx(p.title)}
                {sev(p.severity)}
              </button>
            ))}
          </div>
        )}
        <p className="muted" id="diyMsg">
          {t(!P ? UI.noDamage : busy ? UI.pending : UI.noPlan)}
        </p>
      </section>
    );
  } else {
    const pl = P.plan;
    const opts = pl.repair_options;
    const needPro = pl.professional_help_required || !opts.length;
    const optI = Math.min(opt, Math.max(opts.length - 1, 0));
    const o = opts[optI];
    const costFor = (i, j) => cache.costs && cache.costs[i + '.' + j];
    const tot = (x) => (x ? range(x.totMin, x.totMax) : cache.priceError ? '—' : '…');

    let body = null;
    if (opts.length) {
      const c = costFor(prob, optI);
      const lines = c ? c.lines : o.materials.map((m) => ({ name: m.name, qtyText: m.quantity_estimate, priced: false }));
      const cell = (l) => {
        if (l.priced && l.totMin != null)
          return (
            <>
              <span title={range(l.lo, l.hi) + (l.unit ? ' / ' + l.unit : '')}>{range(l.totMin, l.totMax)}</span>
              {l.mismatch && <span className="warnmark" title={t(UI.unitMix)}>⚠</span>}
            </>
          );
        return cache.costs ? t(UI.priceNone) : cache.priceError ? '—' : stages.price === 'active' ? '…' : '—';
      };
      const have = c && c.totMin != null;
      const total = have ? range(c.totMin, c.totMax) : cache.priceError ? '—' : '…';

      const R = cache.prices;
      const notes = [];
      if (cache.priceError) notes.push(t(UI.priceFail));
      else if (!cache.costs && stages.price === 'active') notes.push(t(UI.priceWait));
      else if (R) {
        notes.push(t(R.price_type === 'grounded_research' ? UI.priceWeb : UI.priceEst));
        if (c && c.missing) notes.push(t(UI.partial));
        if (c && c.mismatch) notes.push(t(UI.unitMix));
        notes.push(t(UI.costNote));
        if (R.research && R.research.research_notes) notes.push(tx(R.research.research_notes));
      }
      const links = ((R && R.sources) || []).filter((s) => /^https?:\/\//i.test(s.url || '')).slice(0, 5);
      const sg = R && R.search_suggestions;
      const hasCaution = (o.safety_precautions && o.safety_precautions.length) || cache.plan.overall_safety_note;

      body = (
        <>
          <div className="opts" id="opts">
            {opts.map((x, j) => (
              <button key={j} type="button" className="opt" aria-pressed={j === optI} onClick={() => f.chooseOpt(j, true)}>
                <i></i>
                <span>
                  <b>
                    {tx(x.title)} • {tot(costFor(prob, j))}
                  </b>
                  <small>
                    {t(UI.aff[x.affordability]) || ''} • {t(UI.diff[x.difficulty]) || ''} — {tx(x.approach)}
                  </small>
                </span>
              </button>
            ))}
          </div>
          <div className="two" id="costs">
            <section className="card">
              <h2>{t(UI.mats)}</h2>
              <table>
                <tbody id="rows">
                  {lines.map((l, k) => (
                    <tr key={k}>
                      <td>{tx(l.name)}</td>
                      <td>{tx(l.qtyText)}</td>
                      <td>{cell(l)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="card">
              <h2>{t(UI.budget)}</h2>
              <dl>
                <dt>{t(UI.mc)}</dt>
                <dd id="mc">{have ? range(c.totMin, c.totMax) : cache.priceError ? '—' : '…'}</dd>
                <dt>{t(UI.tc)}</dt>
                <dd id="tc">{t(UI.notIncl)}</dd>
                <dt className="tot">{t(UI.tot)}</dt>
                <dd className="tot" id="tot">{total}</dd>
              </dl>
              <p className="muted" id="priceNote">{notes.join(' ')}</p>
              {links.length > 0 && (
                <div id="sources" className="muted">
                  <b>{t(UI.srcs)}</b>
                  <ul>
                    {links.map((s, i) => (
                      <li key={i}>
                        <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || s.url}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {/* Google asks that search suggestions from grounded answers be shown; sandboxed HTML supplied by Google. */}
              {sg && (
                <div id="gsug">
                  <iframe
                    sandbox="allow-popups allow-popups-to-escape-sandbox"
                    title="Google Search suggestions"
                    srcDoc={'<base target="_blank">' + sg}
                  />
                </div>
              )}
            </section>
          </div>
          <section className="card" id="procCard">
            <h2>{t(UI.proc)}</h2>
            {hasCaution && (
              <div id="precautions">
                <List title={t(UI.cautions)} items={(o.safety_precautions || []).map(tx)} />
                {cache.plan.overall_safety_note && <p className="muted">{tx(cache.plan.overall_safety_note)}</p>}
              </div>
            )}
            <Steps steps={o.steps.map(tx)} done={done} onToggle={f.toggleStep} />
            <div id="limits">
              {o.requires_professional && <p className="pro-flag">{t(UI.needPro)}</p>}
              <List title={t(UI.limits)} items={(o.limitations || []).map(tx)} />
            </div>
          </section>
        </>
      );
    }

    guide = (
      <>
        <section id="diy">
          <h2>{t(UI.pick)}</h2>
          {live.problems.length > 1 && (
            <div className="probs" id="probs">
              {live.problems.map((p, i) => (
                <button key={i} type="button" className="prob" aria-pressed={i === prob} onClick={() => f.chooseProb(i)}>
                  {i + 1}. {tx(p.title)}
                  {sev(p.severity)}
                </button>
              ))}
            </div>
          )}
        </section>
        {needPro && (
          <section className="card" id="pro">
            <h2>{t(UI.needPro)}</h2>
            <p>{tx(pl.reason)}</p>
            <List title={t(UI.safeNow)} items={(pl.safety_actions || []).map(tx)} />
            {!opts.length && <p className="muted">{t(UI.noDiy)}</p>}
          </section>
        )}
        {body}
      </>
    );
  }

  const A = live && live.analysis;

  return (
    <>
      <header id="top">
        <div className="wrap">
          <Link className="logo" to="/" aria-label="Aashray home">
            <svg viewBox="0 0 40 40" fill="currentColor">
              <path d="M15 2h10l15 36H28v-9l-8-7-8 7v9H0z" />
            </svg>
            ashray
          </Link>
          <nav>
            <Link to="/">{t(UI.home)}</Link>
            {HOUSES.map((h) => (
              <a
                key={h}
                href="#top"
                aria-current={house === h}
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  f.resetAll(h);
                }}
              >
                {t(UI[h])}
              </a>
            ))}
          </nav>
          <div className="tools">
            <div className="lang">
              <button type="button" aria-pressed={idx === 0} onClick={() => setLang('en')}>English</button>
              <button type="button" aria-pressed={idx === 1} onClick={() => setLang('hi')}>हिंदी</button>
            </div>
            <button className="speak" type="button" aria-label="Read the guide aloud" title="Read aloud" onClick={speak}>
              <SpeakIcon />
            </button>
            <ProfileMenu variant="repair" />
          </div>
        </div>
      </header>

      <main className="wrap">
        <section className="card">
          <div className="drop">
            <h2>{t(UI.show)}</h2>
            <div>
              <label className="cam" title="Add a photo">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M3 7h4l2-3h6l2 3h4v13H3z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                <input
                  id="file"
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  aria-label="Add a photo of the damage"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    e.target.value = '';
                    if (file) f.choosePhoto(file);
                  }}
                />
              </label>
              {photo && <img id="thumb" src={photo.url} alt="Selected photo" />}
              <button id="analyse" type="button" disabled={busy} onClick={() => f.analyse()}>
                {busy ? t(UI.busy) : t(UI.analyse)}
              </button>
            </div>
          </div>
          <label className="loc" htmlFor="loc">
            <span>{t(UI.loc)}</span>
            <input id="loc" type="text" maxLength={100} autoComplete="address-level2" placeholder={t(UI.locph)} value={loc} onChange={(e) => f.setLoc(e.target.value)} />
          </label>
          <div id="stages" className="stages" hidden={!showStages} aria-label="Progress">
            <span data-stage="read" data-state={stages.read}>{t(UI.stRead)}</span>
            <span data-stage="plan" data-state={stages.plan}>{t(UI.stPlan)}</span>
            <span data-stage="price" data-state={stages.price}>{t(UI.stPrice)}</span>
            <span data-stage="model" data-state={stages.model}>{t(UI.stModel)}</span>
          </div>
          <p id="msg" className={'msg' + (msg && msg.info ? ' info' : '')} role="alert" hidden={!msg}>
            {msgText(msg)}
          </p>
        </section>

        <section className="card" id="compare" ref={compareRef}>
          <div>
            <h2>{t(UI.cur)}</h2>
            {photo && (
              <div id="current">
                <PhotoBox photo={photo} live={live} prob={prob} alt="Home needing repair" tx={tx} />
                <p id="caption">
                  {live && P ? (
                    <>
                      {tx(P.title)}
                      {sev(P.severity)}
                    </>
                  ) : (
                    t(UI.photoCap)
                  )}
                </p>
              </div>
            )}
            {!photo && (
              <p id="none">
                {idx
                  ? 'इस घर की फ़ोटो जोड़ें। नीचे 3D मॉडल में खराबी दिखाने के लिए "पहले" चुनें।'
                  : 'Add a photo of this home. Choose "Original" on the 3D model to see the example damage.'}
              </p>
            )}
          </div>
          <div>
            <h2>{t(UI.exp)}</h2>
            <HouseViewer house={house} live={!!live} repaired={repaired} opt={live ? 0 : opt} geometry={liveGeometry} dragText={t(UI.drag)} />
            <div className="seg" hidden={!!live && !liveGeometry}>
              <button type="button" aria-pressed={!repaired} onClick={() => f.setRepaired(false)}>{t(UI.orig)}</button>
              <button type="button" aria-pressed={repaired} onClick={() => f.setRepaired(true)}>{t(UI.rep)}</button>
            </div>
          </div>
        </section>
        <p className="muted" id="note" role="status">{note}</p>

        {A && (
          <section className="card" id="alerts">
            <h2>{t(UI.assess)}</h2>
            <div id="alertBody">
              <p>{tx(A.overall_assessment)}</p>
              {A.professional_inspection_required && <p className="pro-flag">{t(UI.proFlag)}</p>}
              {A.safety_warnings && A.safety_warnings.length > 0 && (
                <>
                  <h3>{t(UI.warns)}</h3>
                  <ul>{A.safety_warnings.map((w, i) => <li key={i}>{tx(w)}</li>)}</ul>
                </>
              )}
              {A.unknowns && A.unknowns.length > 0 && (
                <details>
                  <summary>{t(UI.unknown)}</summary>
                  <ul>{A.unknowns.map((w, i) => <li key={i}>{tx(w)}</li>)}</ul>
                </details>
              )}
            </div>
          </section>
        )}

        {guide}

        <p className="muted" id="about">{t(UI.aboutRead)}</p>
        {live && idx === 1 && translating && <p className="muted" id="aiNote" role="status">{t(UI.trWait)}</p>}
        {live && idx === 1 && !translating && trFailed && (
          <p className="muted" id="aiNote" role="status">
            {t(UI.trFail)}{' '}
            <button type="button" onClick={retryTr} style={{ background: 'none', border: 0, padding: 0, color: 'inherit', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>
              {t(UI.trRetry)}
            </button>
          </p>
        )}
      </main>

      <button className={'speak' + (reading ? ' on' : '')} id="fab" type="button" aria-label="Read the guide aloud" title="Read aloud" onClick={speak}>
        <SpeakIcon />
      </button>
    </>
  );
}
