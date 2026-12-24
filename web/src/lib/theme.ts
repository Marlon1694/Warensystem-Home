import { useEffect, useRef, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'warensystem:theme';

function read(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

function apply(preference: ThemePreference) {
  const root = document.documentElement;
  if (preference === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', preference);
}

/**
 * Gespeicherte Auswahl beim Start anwenden, bevor etwas gezeichnet wird. Sonst
 * gälte sie erst, nachdem eine Seite mit Umschalter offen war.
 */
export function applyStoredTheme() {
  try {
    const stored = read();
    if (stored !== 'system') apply(stored);
  } catch {
    // Kein Zugriff auf den Speicher: es bleibt bei der Vorgabe des Geräts.
  }
}

/**
 * Hell/dunkel folgt standardmäßig dem Gerät. Eine bewusste Auswahl gewinnt und
 * bleibt auf diesem Gerät gespeichert.
 */
export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    try {
      return read();
    } catch {
      return 'system';
    }
  });

  // Der erste Durchlauf entspricht dem Start, dort ist schon alles gesetzt.
  const started = useRef(preference);

  useEffect(() => {
    if (started.current === preference) return;
    started.current = preference;
    apply(preference);
    try {
      if (preference === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Privater Modus: die Auswahl gilt dann nur für diese Sitzung.
    }
  }, [preference]);

  return { preference, setPreference };
}
