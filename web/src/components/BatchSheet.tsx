import { useEffect, useState } from 'react';
import { Sheet } from './Sheet';
import { DateField } from './DateField';
import { IconOpen } from './Icons';
import { Field, QuantityStepper } from './ui';
import { useToast } from './Toast';
import { useDeleteBatch, useLocations, useMoveBatch, useOpenBatch, useUpdateBatch } from '../api/hooks';
import { useFeatures } from '../lib/features';
import { formatDate, formatQuantity } from '../lib/format';
import type { StockBatch, Undo } from '../types';

interface BatchSheetProps {
  batch: StockBatch | null;
  open: boolean;
  onClose: () => void;
}

/** Einzelnen Bestandsposten korrigieren, umlagern oder entfernen. */
export function BatchSheet({ batch, open, onClose }: BatchSheetProps) {
  const locations = useLocations();
  const updateBatch = useUpdateBatch();
  const moveBatch = useMoveBatch();
  const deleteBatch = useDeleteBatch();
  const openBatch = useOpenBatch();
  const features = useFeatures();
  const toast = useToast();

  const [quantity, setQuantity] = useState(1);
  const [bestBefore, setBestBefore] = useState('');
  const [opened, setOpened] = useState(false);
  const [targetLocation, setTargetLocation] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !batch) return;
    setQuantity(batch.quantity);
    setBestBefore(batch.best_before ?? '');
    setOpened(batch.opened);
    setTargetLocation(batch.location_id);
    setError(null);
  }, [open, batch]);

  if (!batch) return null;

  const pending = updateBatch.isPending || moveBatch.isPending || deleteBatch.isPending || openBatch.isPending;
  const locationChanged = targetLocation !== null && targetLocation !== batch.location_id;

  async function save() {
    if (!batch) return;
    setError(null);

    try {
      let undo: Undo | undefined;
      // Ortswechsel läuft über die Umlagerungsbuchung, damit die Bewegung im
      // Journal auftaucht; alles Übrige ist eine Korrektur am Posten.
      if (locationChanged) {
        ({ undo } = await moveBatch.mutateAsync({
          stock_item_id: batch.id,
          to_location_id: targetLocation as number,
          quantity: Math.min(quantity, batch.quantity),
        }));
      }

      if (!locationChanged || quantity !== batch.quantity || bestBefore !== (batch.best_before ?? '') || opened !== batch.opened) {
        const updated = await updateBatch.mutateAsync({
          id: batch.id,
          quantity,
          best_before: bestBefore || null,
          opened,
        });
        // Zwei Buchungen auf einmal lassen sich nicht mit einem Knopf zurücknehmen.
        undo = locationChanged ? undefined : updated.undo;
      }

      toast.notify('Posten aktualisiert', undo);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Speichern fehlgeschlagen');
    }
  }

  /** Eine Packung anbrechen: sie wird vom Posten getrennt und läuft früher ab. */
  async function openOne() {
    if (!batch) return;
    try {
      const { undo, batch: open } = await openBatch.mutateAsync(batch.id);
      toast.notify(open?.best_before ? `Geöffnet, haltbar bis ${formatDate(open.best_before)}` : 'Geöffnet', undo);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Öffnen fehlgeschlagen');
    }
  }

  async function remove() {
    if (!batch) return;
    if (!window.confirm(
      `Posten mit ${formatQuantity(batch.quantity, batch.unit)} ersatzlos entfernen? ` +
      'Für Verbrauch oder Entsorgung stattdessen die Buchung nutzen, damit die Statistik stimmt.',
    )) return;

    try {
      const { undo } = await deleteBatch.mutateAsync(batch.id);
      toast.notify('Posten entfernt', undo);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Entfernen fehlgeschlagen');
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Posten bearbeiten"
      description={`${formatQuantity(batch.quantity, batch.unit)} in ${batch.location_name}`}
      footer={
        <div className="stack stack--tight">
          <div className="btn-row">
            <button type="button" className="btn" onClick={onClose} disabled={pending}>Abbrechen</button>
            <button type="button" className="btn btn--primary" onClick={save} disabled={pending}>
              {pending ? <span className="spinner" /> : 'Speichern'}
            </button>
          </div>
          <button type="button" className="btn btn--danger btn--block" onClick={remove} disabled={pending}>
            Posten entfernen
          </button>
        </div>
      }
    >
      <div className="stack">
        {features.opened && !batch.opened ? (
          <button type="button" className="btn btn--tint btn--block" onClick={() => void openOne()} disabled={pending}>
            <IconOpen size={19} /> {batch.quantity > 1 ? 'Eine Packung öffnen' : 'Jetzt öffnen'}
          </button>
        ) : null}

        <Field label={`Menge in ${batch.unit}`}>
          <QuantityStepper value={quantity} unit={batch.unit} onChange={setQuantity} />
        </Field>

        <Field label="Lagerort" htmlFor="batch-location" hint={locationChanged ? 'Wird als Umlagerung gebucht.' : undefined}>
          <select
            id="batch-location"
            className="select"
            value={targetLocation ?? ''}
            onChange={(event) => setTargetLocation(Number(event.target.value))}
          >
            {locations.data?.map((location) => (
              <option key={location.id} value={location.id}>{location.name}</option>
            ))}
          </select>
        </Field>

        <DateField id="batch-mhd" value={bestBefore} onChange={setBestBefore} />

        <label className="row" style={{ gap: 'var(--space-2)' }}>
          <input
            type="checkbox"
            checked={opened}
            onChange={(event) => setOpened(event.target.checked)}
            style={{ width: 20, height: 20 }}
          />
          <span>Angebrochen – wird beim Verbrauch zuerst abgebucht</span>
        </label>

        {error ? <p className="notice notice--critical" role="alert">{error}</p> : null}
      </div>
    </Sheet>
  );
}
