import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from './Art';
import { IconCart, IconChart, IconHome, IconPot, IconPutAway, IconScan, IconSettings, IconStock } from './Icons';
import { useOverview } from '../api/hooks';
import { useFeatures } from '../lib/features';

const TABS = [
  { to: '/', label: 'Übersicht', Icon: IconHome, end: true },
  { to: '/bestand', label: 'Bestand', Icon: IconStock, end: false },
  { to: '/scannen', label: 'Scannen', Icon: IconScan, end: false },
  { to: '/einkauf', label: 'Einkauf', Icon: IconCart, end: false },
  { to: '/auswertung', label: 'Auswertung', Icon: IconChart, end: false },
];

interface LayoutProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  leading?: ReactNode;
  /** Startseite: auf dem Handy steht statt des Titels das App-Zeichen. */
  home?: boolean;
  children: ReactNode;
}

export function Layout({ title, subtitle, actions, leading, home = false, children }: LayoutProps) {
  const overview = useOverview();
  const features = useFeatures();
  const openShoppingItems = overview.data?.shopping_open ?? 0;

  return (
    <div className={home ? 'app app--home' : 'app'}>
      <header className="app__header">
        <div className="app__header-row">
          {leading}
          {home ? (
            <span className="brand brand--header"><Logo size={30} /> Warensystem Home</span>
          ) : null}
          <div className="app__title">
            <h1>{title}</h1>
            {subtitle ? <p className="app__subtitle truncate">{subtitle}</p> : null}
          </div>
          {actions}
        </div>
      </header>

      <main className="app__main">{children}</main>

      {/* Auf dem Handy die Leiste unten, am Rechner die Spalte links. */}
      <nav className="nav" aria-label="Hauptbereiche">
        <Link to="/" className="brand nav__brand"><Logo size={34} /> Warensystem Home</Link>

        {TABS.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={to === '/scannen' ? 'nav__item nav__item--scan' : 'nav__item'}
          >
            <span className="nav__icon-wrap">
              <Icon size={23} />
              {to === '/einkauf' && openShoppingItems > 0 ? (
                <span className="nav__badge" aria-hidden="true">{openShoppingItems}</span>
              ) : null}
            </span>
            {label}
            {to === '/einkauf' && openShoppingItems > 0 ? (
              <span className="visually-hidden">{openShoppingItems} offene Einträge</span>
            ) : null}
          </NavLink>
        ))}

        {features.put_away ? (
          <NavLink to="/einraeumen" className="nav__item nav__extra">
            <span className="nav__icon-wrap"><IconPutAway size={23} /></span>
            Einräumen
          </NavLink>
        ) : null}
        {features.mealie ? (
          <NavLink to="/kochen" className="nav__item nav__extra">
            <span className="nav__icon-wrap"><IconPot size={23} /></span>
            Kochen
          </NavLink>
        ) : null}

        <NavLink to="/einstellungen" className="nav__item nav__settings">
          <span className="nav__icon-wrap"><IconSettings size={23} /></span>
          Einstellungen
        </NavLink>
      </nav>
    </div>
  );
}
