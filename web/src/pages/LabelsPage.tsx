import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BackButton } from '../components/BackButton';
import { IconCheck, IconPrint, IconTag } from '../components/Icons';
import { Layout } from '../components/Layout';
import { ChipGroup, EmptyState, ListSkeleton } from '../components/ui';
import { useBatches, useLocations } from '../api/hooks';
import { formatDate, formatQuantity } from '../lib/format';
import { labelUrl, qrPath } from '../lib/label';
import type { StockBatch } from '../types';

/** Etiketten für Eingefrorenes und Eingemachtes, je Posten eins. */
export function LabelsPage() {
  const [params] = useSearchParams();
  const productId = Number(params.get('artikel')) || undefined;
  const locations = useLocations();
  const [location, setLocation] = useState<number | null>(null);
  const [size, setSize] = useState<'a4' | 'roll'>('a4');
  const batches = useBatches({ product: productId, location: location ?? undefined });
  // Vom Artikel aus sind alle gewählt, sonst wählt man selbst.
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const isPicked = (batch: StockBatch) => picked[batch.id] ?? Boolean(productId);
  const chosen = batches.data?.filter(isPicked) ?? [];

  return (
    <Layout title="Etiketten" subtitle="Scannen öffnet den Artikel" leading={<BackButton />}>
      <div className="stack no-print">
        {productId ? null : (
          <ChipGroup
            label="Lagerort"
            value={location}
            onChange={setLocation}
            options={[{ value: null, label: 'Alle' }, ...(locations.data ?? []).map((row) => ({ value: row.id as number | null, label: row.name }))]}
          />
        )}

        {batches.isPending ? <ListSkeleton /> : null}
        {batches.data?.length === 0 ? <div className="card"><EmptyState icon={<IconTag size={30} />} title="Hier liegt nichts" /></div> : null}
        {batches.data && batches.data.length > 0 ? (
          <ul className="list">
            {batches.data.map((batch) => (
              <li key={batch.id}>
                <button type="button" className="list__item" aria-pressed={isPicked(batch)} onClick={() => setPicked((current) => ({ ...current, [batch.id]: !isPicked(batch) }))}>
                  <span className={isPicked(batch) ? 'tick tick--on' : 'tick'}><IconCheck size={16} /></span>
                  <span className="list__body">
                    <span className="list__title">{batch.product_name}</span>
                    <span className="list__meta">{batch.location_name} · {batch.best_before ? `bis ${formatDate(batch.best_before)}` : 'ohne MHD'}</span>
                  </span>
                  <span className="list__value">{formatQuantity(batch.quantity, batch.unit)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <ChipGroup label="Format" value={size} onChange={setSize} options={[{ value: 'a4', label: 'A4-Bogen, zwei Spalten' }, { value: 'roll', label: 'Etikettendrucker 62 × 29 mm' }]} />
        <button type="button" className="btn btn--primary btn--block" disabled={chosen.length === 0} onClick={() => window.print()}>
          <IconPrint size={18} /> {chosen.length > 0 ? `${chosen.length} drucken` : 'Etiketten auswählen'}
        </button>
      </div>

      {chosen.length > 0 ? (
        <>
          <style>{`@page { ${size === 'roll' ? 'size: 62mm 29mm; margin: 0' : 'size: A4; margin: 10mm'} }`}</style>
          <div className={`labels labels--${size}`}>
            {chosen.map((batch) => <Label key={batch.id} batch={batch} />)}
          </div>
        </>
      ) : null}
    </Layout>
  );
}

function Label({ batch }: { batch: StockBatch }) {
  const code = useMemo(() => qrPath(labelUrl(batch.product_id)), [batch.product_id]);
  return (
    <div className="label">
      <svg viewBox={`0 0 ${code.size} ${code.size}`} shapeRendering="crispEdges" role="img" aria-label="QR-Code"><path d={code.path} fill="#000" /></svg>
      <div>
        <strong>{batch.product_name}</strong>
        <span>{formatQuantity(batch.quantity, batch.unit)}</span>
        <span>vom {formatDate(batch.created_at)}</span>
        {batch.best_before ? <span>bis <b>{formatDate(batch.best_before)}</b></span> : null}
      </div>
    </div>
  );
}
