import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductArt } from '../components/Art';
import { BarcodeCamera } from '../components/BarcodeCamera';
import { IconCheck, IconStock } from '../components/Icons';
import { Layout } from '../components/Layout';
import { Sheet } from '../components/Sheet';
import { LookSheet, PickSheet, TakeSheet } from '../components/StockSheets';
import { StoreSheet, type Booking, type InHand } from '../components/StoreSheet';
import { useToast } from '../components/Toast';
import { api } from '../api/client';
import { useBarcodeLookup, useShoppingList } from '../api/hooks';
import { useFeatures } from '../lib/features';
import { formatQuantity } from '../lib/format';
import { productFromLabel } from '../lib/scan-code';
import type { Product, ShoppingItem } from '../types';

const MODES = {
  in: { label: 'Rein', hint: 'Einen nach dem anderen einlagern' },
  out: { label: 'Raus', hint: 'Verbrauchtes oder Entsorgtes austragen' },
  look: { label: 'Nachsehen', hint: 'Nur anschauen, nichts buchen' },
} as const;
type Mode = keyof typeof MODES;

type Open =
  | { sheet: 'store'; hand: InHand }
  | { sheet: 'take' | 'look'; id: number }
  | { sheet: 'pick' }
  | { sheet: 'missing'; hand: InHand };

let counter = 0;
const nextKey = () => { counter += 1; return counter; };

/** Ein Einstieg für alles mit Barcode: einlagern, entnehmen oder nachsehen. */
export function ScanPage() {
  const list = useShoppingList();
  const lookup = useBarcodeLookup();
  const toast = useToast();
  const features = useFeatures();
  // Beginnt immer mit „Rein“.
  const [mode, setMode] = useState<Mode>('in');
  const [open, setOpen] = useState<Open | null>(null);
  const [booked, setBooked] = useState<Booking[]>([]);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const [lastLocation, setLastLocation] = useState<number | null>(null);
  const [lastCode, setLastCode] = useState<string | null>(null);
  // Neuer Schlüssel startet die Kamera nach jedem Fund frisch.
  const [round, setRound] = useState(0);

  const bought = list.data?.filter((item) => item.done) ?? [];
  const shown = booked.filter((entry) => (entry.done === 'eingelagert') === (mode === 'in'));

  const store = (hand: Omit<InHand, 'key'>) => setOpen({ sheet: 'store', hand: { key: nextKey(), ...hand } });
  const storeProduct = (product: Product) => store({
    product, name: product.name, brand: null, barcode: null, item: list.data?.find((item) => item.product_id === product.id) ?? null,
  });

  function close() {
    setOpen(null);
    setCode('');
    setRound((value) => value + 1);
  }

  function done(entry: Booking) {
    setBooked((current) => [entry, ...current]);
    toast.notify(`${entry.amount} ${entry.name} ${entry.done}`, entry.undo, () => {
      setBooked((current) => current.filter((row) => row.key !== entry.key));
    });
    close();
  }

  async function resolve(raw: string) {
    setLastCode(raw);
    try {
      const own = productFromLabel(raw);
      const found = own
        ? { product: await api.get<Product>(`/products/${own}`), suggestion: null, barcode: null }
        : await lookup.mutateAsync(raw);
      if (found.product && mode !== 'in') {
        setOpen({ sheet: mode === 'out' ? 'take' : 'look', id: found.product.id });
      } else if (found.product) {
        storeProduct(found.product);
      } else {
        const hand = { key: nextKey(), product: null, name: found.suggestion?.name ?? '', brand: found.suggestion?.brand ?? null, barcode: found.barcode, item: null };
        setOpen({ sheet: mode === 'in' ? 'store' : 'missing', hand });
      }
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Nachschlagen fehlgeschlagen');
      close();
    }
  }

  async function takeFromList(item: ShoppingItem) {
    try {
      const product = item.product_id ? await api.get<Product>(`/products/${item.product_id}`) : null;
      store({ product, name: item.name, brand: null, barcode: null, item });
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Artikel nicht gefunden');
    }
  }

  return (
    <Layout title="Scannen" subtitle={MODES[mode].hint}>
      <div className="stack">
        <div className="modes" role="group" aria-label="Was möchtest du tun?">
          {(Object.keys(MODES) as Mode[]).map((key) => (
            <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>{MODES[key].label}</button>
          ))}
        </div>

        {open ? <div className="viewfinder" aria-hidden="true" /> : (
          <BarcodeCamera key={round} skip={lastCode} onCode={(text) => void resolve(text)} />
        )}

        <div className="btn-row">
          <button type="button" className="btn" aria-expanded={typing} onClick={() => setTyping(!typing)}>Nummer eintippen</button>
          {mode === 'in' ? (
            <button type="button" className="btn" onClick={() => store({ product: null, name: '', brand: null, barcode: null, item: null })}>Ohne Barcode</button>
          ) : (
            <button type="button" className="btn" onClick={() => setOpen({ sheet: 'pick' })}>Aus dem Bestand</button>
          )}
        </div>

        {typing ? (
          <form
            className="row"
            style={{ gap: 'var(--space-2)' }}
            onSubmit={(event) => { event.preventDefault(); if (code.trim()) void resolve(code.trim()); }}
          >
            <input
              className="input"
              inputMode="numeric"
              placeholder="z. B. 4000417025005"
              aria-label="Barcode eintippen"
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <button type="submit" className="btn" disabled={!code.trim() || lookup.isPending}>Suchen</button>
          </form>
        ) : null}

        {mode === 'in' && features.bulk ? (
          <Link to="/einraeumen/mehrere" className="btn btn--tint btn--block"><IconStock size={18} /> Kassenbon, Fotos oder Bestellung</Link>
        ) : null}

        {mode === 'in' && bought.length > 0 ? (
          <section aria-labelledby="bought-heading">
            <div className="section-title">
              <h2 id="bought-heading">Noch im Wagen</h2>
              <span className="small muted">{bought.length}</span>
            </div>
            <ul className="list">
              {bought.map((item) => (
                <li key={item.id}>
                  <button type="button" className="list__item" onClick={() => void takeFromList(item)}>
                    <ProductArt name={item.name} category={item.category_name} imageUrl={item.image_url} size="sm" />
                    <span className="list__body"><span className="list__title">{item.name}</span></span>
                    <span className="list__value">{formatQuantity(item.quantity, item.unit)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {mode !== 'look' && shown.length > 0 ? (
          <section aria-labelledby="booked-heading">
            <div className="section-title"><h2 id="booked-heading">{mode === 'in' ? 'Gerade eingelagert' : 'Gerade entnommen'}</h2></div>
            <ul className="list">
              {shown.map((entry) => (
                <li key={entry.key} className="list__item">
                  <ProductArt name={entry.name} category={entry.category} imageUrl={entry.image} size="sm" />
                  <div className="list__body">
                    <div className="list__title">{entry.name}</div>
                    <div className="list__meta"><span className="truncate">{entry.text}</span></div>
                  </div>
                  <IconCheck size={18} className="list__done" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {open?.sheet === 'store' ? (
        <StoreSheet
          key={open.hand.key}
          hand={open.hand}
          lastLocation={lastLocation}
          onClose={close}
          onStored={(entry, location) => { setLastLocation(location); done(entry); }}
        />
      ) : null}
      {open?.sheet === 'take' ? <TakeSheet id={open.id} onClose={close} onTaken={(entry) => done({ key: nextKey(), ...entry })} /> : null}
      {open?.sheet === 'look' ? (
        <LookSheet
          id={open.id}
          onClose={close}
          onTake={() => { setMode('out'); setOpen({ sheet: 'take', id: open.id }); }}
          onStore={(product) => { setMode('in'); storeProduct(product); }}
        />
      ) : null}
      {open?.sheet === 'pick' ? <PickSheet onClose={close} onPick={(id) => setOpen({ sheet: mode === 'out' ? 'take' : 'look', id })} /> : null}
      {open?.sheet === 'missing' ? (
        <Sheet open onClose={close} title={open.hand.name || 'Unbekannter Barcode'} description={open.hand.barcode ?? undefined}>
          <div className="stack">
            <p>Dieser Barcode gehört noch zu keinem deiner Artikel.</p>
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => setOpen({ sheet: 'pick' })}>Aus dem Bestand</button>
              <button type="button" className="btn" onClick={() => { setMode('in'); setOpen({ sheet: 'store', hand: open.hand }); }}>Einlagern</button>
            </div>
          </div>
        </Sheet>
      ) : null}
    </Layout>
  );
}
