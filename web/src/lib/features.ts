import { useSettings } from '../api/hooks';

/**
 * Zusatzfunktionen, die sich einzeln abschalten lassen. Helfer in der App sind
 * von Haus aus an und stören nicht; Anbindungen nach außen sind aus, bis sie
 * jemand einrichtet.
 */
export const FEATURES = {
  put_away: { label: 'Einräumen', hint: 'Nach dem Einkauf einen Artikel nach dem anderen scannen.', preset: true },
  bulk: { label: 'Mehrere auf einmal', hint: 'Aus Kassenbon, Fotos mit Barcodes oder Bestellbestätigung.', preset: true },
  stock_only: { label: 'Nur Lagerware vom Kassenbon', hint: 'Alltägliches bleibt draußen. Die App merkt sich deine Auswahl.', preset: false },
  scan_date: { label: 'MHD mit der Kamera lesen', hint: 'Kamera-Knopf neben jedem Datumsfeld.', preset: true },
  estimate_date: { label: 'MHD schätzen', hint: 'Bei „Mehrere auf einmal“, wo kein Datum bekannt ist.', preset: true },
  opened: { label: 'Haltbarkeit nach dem Öffnen', hint: 'Geöffnete Packungen laufen früher ab.', preset: true },
  min_stock: { label: 'Mindestbestand vorschlagen', hint: 'Aus deinem Verbrauch, unter Auswertung.', preset: true },
  labels: { label: 'Etiketten mit QR-Code', hint: 'Für Eingefrorenes und Eingemachtes.', preset: true },
  home_assistant: { label: 'Home Assistant', hint: 'Sensoren, Meldungen aufs Handy und Sprache.', preset: false },
} as const;

export type FeatureKey = keyof typeof FEATURES;
export const FEATURE_KEYS = Object.keys(FEATURES) as FeatureKey[];

export function readFeatures(raw: string | undefined): Record<FeatureKey, boolean> {
  let saved: Partial<Record<FeatureKey, boolean>> = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    // Unlesbar: dann gelten die Vorgaben.
  }
  return Object.fromEntries(
    FEATURE_KEYS.map((key) => [key, saved[key] ?? FEATURES[key].preset]),
  ) as Record<FeatureKey, boolean>;
}

export function useFeatures() {
  const { data } = useSettings();
  return { ...readFeatures(data?.features), mealie: data?.mealie_enabled === '1', mealie_sync: data?.mealie_sync === '1', gemini: data?.gemini_enabled === '1' };
}
