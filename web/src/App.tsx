import { Suspense, lazy, useLayoutEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { StockPage } from './pages/StockPage';
import { ProductPage } from './pages/ProductPage';
import { ProductFormPage } from './pages/ProductFormPage';
import { ShoppingPage } from './pages/ShoppingPage';
import { StatsPage } from './pages/StatsPage';
import { SettingsPage } from './pages/SettingsPage';
import { CookingPage } from './pages/CookingPage';
import { RecipePage } from './pages/RecipePage';
import { MealieSettingsPage } from './pages/MealieSettingsPage';
import { GeminiSettingsPage } from './pages/GeminiSettingsPage';
import { HomeAssistantPage } from './pages/HomeAssistantPage';
import { applyStoredTheme } from './lib/theme';

applyStoredTheme();

// Die Barcode-Bibliothek wiegt einige hundert Kilobyte und wird nur beim
// Scannen gebraucht – deshalb erst dann laden.
const ScanPage = lazy(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })));

const PutAwayPage = lazy(() => import('./pages/PutAwayPage').then((m) => ({ default: m.PutAwayPage })));
const BulkIntakePage = lazy(() => import('./pages/BulkIntakePage').then((m) => ({ default: m.BulkIntakePage })));
const LabelsPage = lazy(() => import('./pages/LabelsPage').then((m) => ({ default: m.LabelsPage })));

export function App() {
  const { pathname } = useLocation();
  const navigation = useNavigationType();

  // Eine neue Seite beginnt oben. Beim Zurückgehen bleibt die Stelle, die der
  // Browser wiederherstellt.
  useLayoutEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigation]);

  return (
    <Suspense fallback={<div className="app"><main className="app__main"><div className="spinner" /></main></div>}>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/bestand" element={<StockPage />} />
        <Route path="/artikel/neu" element={<ProductFormPage />} />
        <Route path="/artikel/:id" element={<ProductPage />} />
        <Route path="/artikel/:id/bearbeiten" element={<ProductFormPage />} />
        <Route path="/scannen" element={<ScanPage />} />
        <Route path="/einkauf" element={<ShoppingPage />} />
        <Route path="/auswertung" element={<StatsPage />} />
        <Route path="/einstellungen" element={<SettingsPage />} />
        <Route path="/einstellungen/mealie" element={<MealieSettingsPage />} />
        <Route path="/einstellungen/home-assistant" element={<HomeAssistantPage />} />
        <Route path="/einstellungen/gemini" element={<GeminiSettingsPage />} />
        <Route path="/einraeumen/mehrere" element={<BulkIntakePage />} />
        <Route path="/einraeumen" element={<PutAwayPage />} />
        <Route path="/etiketten" element={<LabelsPage />} />
        <Route path="/kochen" element={<CookingPage />} />
        <Route path="/kochen/:slug" element={<RecipePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
