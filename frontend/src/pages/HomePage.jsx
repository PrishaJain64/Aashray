/* Home page (route "/"): hero, housing categories, how it works, photo upload and tools. */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import usePageStyles from '../hooks/usePageStyles';
import usePageMeta from '../hooks/usePageMeta';
import useReadAloud from '../hooks/useReadAloud';
import ProfileMenu from '../components/ProfileMenu';
import ModalDialog from '../components/ModalDialog';
import HutCanvas from '../components/HutCanvas';
import MicIcon from '../components/MicIcon';
import { T, RATE } from '../lib/homeText';
import { save as parkPhoto } from '../lib/photoStore';

import homeCss from '../../static/css/home.css?inline';
import profileCss from '../styles/profile.css?inline';

const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const DESCRIPTION =
  'Aashray is a bilingual English and Hindi guide that helps rural families protect tin-sheet houses, plastic shelters and mud huts from winter cold, leaks and damp. It offers repair tips by housing type, a photo guidance tool, a simple repair diagram and a rough cost estimator.';

const HOUSES = [
  { key: 'tin', img: 'tin-house.jpg', alt: 'Tin-sheet house with a rusty corrugated roof', title: 'tin', text: 'tinD' },
  { key: 'plastic', img: 'plastic-shelter.jpg', alt: 'Shelter made of plastic sheets over a wooden frame', title: 'pla', text: 'plaD' },
  { key: 'mud', img: 'mud-hut.jpg', alt: 'Round mud hut with a thatched roof', title: 'mud', text: 'mudD' },
];

const STEP_ICONS = [
  <path key="a" d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6" />,
  <g key="b">
    <circle cx="11" cy="11" r="6" />
    <path d="M16 16l5 5" />
  </g>,
  <g key="c">
    <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
    <circle cx="12" cy="13" r="3.5" />
  </g>,
  <path key="d" d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z" />,
  <path key="e" d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5" />,
  <g key="f">
    <path d="M9 4h6v3H9zM7 5H5v16h14V5h-2" />
    <path d="M9 14l2 2 4-4" />
  </g>,
];

/* ------------------------------------------------------------ dialogs */
function CostDialog({ t }) {
  const [type, setType] = useState('tin');
  const [area, setArea] = useState(120);
  const n = Math.max(1, Math.min(2000, +area || 0));
  const r = RATE[type];
  return (
    <>
      <h3 id="dT">{t.bCost}</h3>
      <label htmlFor="cT">{t.rep}</label>
      <select id="cT" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="tin">{t.tin}</option>
        <option value="plastic">{t.pla}</option>
        <option value="mud">{t.mud}</option>
      </select>
      <label htmlFor="cA">{t.area}</label>
      <input id="cA" type="number" min="1" max="2000" value={area} onChange={(e) => setArea(e.target.value)} />
      <p style={{ margin: '1rem 0 0' }}>{t.est}</p>
      <div className="big" id="cR">
        {rupees(n * r[0])} – {rupees(n * r[1])}
      </div>
      <p className="warn">{t.estN}</p>
    </>
  );
}

const PARTS = ['roof', 'wall', 'base'];

function ModelDialog({ t }) {
  const [sel, setSel] = useState(0);
  return (
    <>
      <h3 id="dT">{t.mT}</h3>
      <p style={{ margin: 0 }}>{t.mH}</p>
      <HutCanvas id="mCv" label={t.mT} highlight={PARTS[sel]} touchAction="none" failText="3D model could not load." />
      <div className="hb" id="hb">
        {PARTS.map((k, i) => (
          <button key={k} type="button" className={'btn sm' + (i === sel ? '' : ' ghost')} onClick={() => setSel(i)}>
            {t.hl[i]}
          </button>
        ))}
      </div>
      <p id="hotTxt">{t.hot[sel]}</p>
      <p className="warn">{t.safe}</p>
    </>
  );
}

/* -------------------------------------------------------------- page */
export default function HomePage() {
  const ready = usePageStyles(homeCss, profileCss);
  const { lang, toggle } = useLang();
  const navigate = useNavigate();
  const t = T[lang];
  usePageMeta('Aashray – Affordable winter home repairs', DESCRIPTION);

  const { reading, toggle: toggleReading } = useReadAloud();
  const read = () =>
    toggleReading(() => ({
      text: [t.h1, t.h2, t.cats, t.tin + '. ' + t.tinD, t.pla + '. ' + t.plaD, t.mud + '. ' + t.mudD, t.howT, t.s1, t.s2, t.s3, t.s4, t.s5, t.s6, t.safe, t.about]
        .filter(Boolean)
        .join('. '),
      lang: lang === 'hi' ? 'hi-IN' : 'en-IN',
    }));

  const [dialog, setDialog] = useState(null); // null | 'cost' | 'model'

  /* ---- photo upload ---- */
  const [picked, setPicked] = useState(null); // { file, url }
  const [err, setErr] = useState(''); // '' | 'fmt' | 'fail'
  const [over, setOver] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => () => picked && URL.revokeObjectURL(picked.url), [picked]);

  function load(file) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setErr('fmt');
      return;
    }
    setErr('');
    setPicked({ file, url: URL.createObjectURL(file) });
  }

  /* Park the photo, then open the repair page, which analyses it with the backend. */
  function analyse() {
    if (!picked || sending) return;
    setSending(true);
    parkPhoto(picked.file).then(
      () => navigate('/app?analyse=1'),
      () => {
        setErr('fail');
        setSending(false);
      }
    );
  }

  function pickFile() {
    document.getElementById('file').click();
  }

  if (!ready) return null;

  return (
    <>
      <header>
        <div className="wrap bar">
          <Link className="logo" to="/" aria-label="Aashray home" onClick={() => window.scrollTo({ top: 0 })}>
            <i role="img" aria-label="Aashray"></i>
          </Link>
          <button className="btn sm" id="lang" type="button" title="Switch language" onClick={toggle}>
            English / हिंदी
          </button>
          <button className={'mic' + (reading ? ' on' : '')} type="button" aria-label="Read this page aloud" onClick={read}>
            <MicIcon size={22} />
          </button>
          <ProfileMenu variant="home" />
        </div>
      </header>

      <main id="top">
        <div className="hero">
          <div className="wrap hw">
            <div className="txt">
              <h1>{t.h1}</h1>
              <p>{t.h2}</p>
              <div className="row">
                <Link className="btn" to="/app">
                  {t.fix}
                </Link>
                <a className="btn ghost" href="#how">
                  {t.how}
                </a>
              </div>
            </div>
          </div>
          <img src="/static/images/hero.jpg" alt="A family of five standing outside their mud-walled home on a winter morning" />
        </div>

        <section id="categories">
          <div className="wrap">
            <h2>{t.cats}</h2>
            <div className="cards">
              {HOUSES.map((h) => (
                <article className="card cat" key={h.key}>
                  <img src={`/static/images/${h.img}`} alt={h.alt} />
                  <div className="b">
                    <h3>{t[h.title]}</h3>
                    <p>{t[h.text]}</p>
                    <Link className="btn" to={`/app?house=${h.key}`}>
                      {t.exp}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how">
          <div className="wrap">
            <h2 id="howH">{t.howT}</h2>
            <ol className="steps" tabIndex={0} aria-labelledby="howH">
              {STEP_ICONS.map((icon, i) => (
                <li key={i}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    {icon}
                  </svg>
                  <span>{t['s' + (i + 1)]}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="tools">
          <div className="wrap">
            <div className="tools">
              <div className="card tool">
                <h3>{t.phT}</h3>
                <div
                  className={'drop' + (over ? ' over' : '')}
                  id="drop"
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setOver(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOver(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setOver(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setOver(false);
                    load(e.dataTransfer.files[0]);
                  }}
                >
                  <div id="dropIn">
                    {picked ? (
                      <>
                        <img src={picked.url} alt="Your photo" />
                        <div className="hb" style={{ justifyContent: 'center' }}>
                          <button className="btn" type="button" id="goAnalyse" disabled={sending} onClick={analyse}>
                            {t.anal}
                          </button>
                          <button className="btn ghost sm" type="button" onClick={pickFile}>
                            {t.chg}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>{t.drop}</div>
                        <button className="btn" type="button" id="pick" onClick={pickFile}>
                          {t.up}
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p id="err" className="note" role="alert">
                  {err && t[err]}
                </p>
                <input
                  type="file"
                  id="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    load(e.target.files[0]);
                    e.target.value = '';
                  }}
                />
                <p className="note">{t.disc}</p>
              </div>

              <div className="card tool">
                <h3>{t.mdT}</h3>
                <div className="two">
                  <div className="mini">
                    <HutCanvas id="thumb" label="3D model of a mud hut. Drag to turn it." failText="3D model could not load." />
                    <h4 className="mh">
                      <button type="button" id="b3d" onClick={() => setDialog('model')}>
                        {t.b3d}
                      </button>
                    </h4>
                  </div>
                  <div className="mini">
                    <svg viewBox="0 0 160 110" aria-hidden="true">
                      <rect x="45" y="6" width="70" height="98" rx="8" fill="none" stroke="var(--green)" strokeWidth="3" />
                      <rect x="54" y="15" width="52" height="16" rx="3" fill="none" stroke="var(--green)" strokeWidth="3" />
                      <g fill="var(--green)">
                        {[42, 60, 78].flatMap((y) =>
                          [54, 73, 92].map((x) => <rect key={x + '-' + y} x={x} y={y} width="14" height="12" rx="2" />)
                        )}
                      </g>
                    </svg>
                    <h4 className="mh">
                      <button type="button" id="bCost" onClick={() => setDialog('cost')}>
                        {t.bCost}
                      </button>
                    </h4>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer id="about">
        <div className="wrap">
          <p>{t.about}</p>
        </div>
      </footer>

      <button className={'mic float' + (reading ? ' on' : '')} type="button" aria-label="Read this page aloud" onClick={read}>
        <MicIcon size={26} />
      </button>

      <ModalDialog open={dialog !== null} onClose={() => setDialog(null)} labelledBy="dT">
        {dialog === 'cost' && <CostDialog t={t} />}
        {dialog === 'model' && <ModelDialog t={t} />}
      </ModalDialog>
    </>
  );
}
