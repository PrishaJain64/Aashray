/* Header shared by the history pages: logo, links, language switch and the profile menu. */
import { Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import ProfileMenu from './ProfileMenu';

const TEXT = {
  en: { home: 'Home', guide: 'Repair guide', history: 'Past history' },
  hi: { home: 'होम', guide: 'मरम्मत गाइड', history: 'पिछला इतिहास' },
};

export default function HistoryHeader() {
  const { lang, idx, setLang } = useLang();
  const t = TEXT[lang];

  return (
    <header id="top">
      <div className="wrap">
        <Link className="logo" to="/" aria-label="Aashray home">
          <svg viewBox="0 0 40 40" fill="currentColor">
            <path d="M15 2h10l15 36H28v-9l-8-7-8 7v9H0z" />
          </svg>
          ashray
        </Link>
        <nav>
          <Link to="/">{t.home}</Link>
          <Link to="/app">{t.guide}</Link>
          <Link to="/history" aria-current="true">
            {t.history}
          </Link>
        </nav>
        <div className="tools">
          <div className="lang">
            <button type="button" aria-pressed={idx === 0} onClick={() => setLang('en')}>English</button>
            <button type="button" aria-pressed={idx === 1} onClick={() => setLang('hi')}>हिंदी</button>
          </div>
          <ProfileMenu variant="repair" />
        </div>
      </div>
    </header>
  );
}
