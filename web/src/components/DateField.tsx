import { useEffect, useRef, useState } from 'react';
import { Sheet } from './Sheet';
import { Field } from './ui';
import { IconCamera } from './Icons';
import { useFeatures } from '../lib/features';
import { findBestBefore } from '../lib/best-before';
import { watchForDate } from '../lib/date-camera';
import { formatDate } from '../lib/format';

/** Datumsfeld fürs MHD, auf Wunsch mit Kamera. */
export function DateField({ id, value, onChange, label = 'Mindestens haltbar bis', hint }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  hint?: string | undefined;
}) {
  const features = useFeatures();
  const [open, setOpen] = useState(false);

  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="row" style={{ gap: 'var(--space-2)' }}>
        <input id={id} type="date" className="input" value={value} onChange={(event) => onChange(event.target.value)} />
        {features.scan_date ? (
          <button type="button" className="btn btn--icon btn--tint" onClick={() => setOpen(true)}>
            <IconCamera />
            <span className="visually-hidden">Datum mit der Kamera lesen</span>
          </button>
        ) : null}
      </div>
      {open ? (
        <DateScanSheet
          onClose={() => setOpen(false)}
          onDate={(date) => { onChange(date); setOpen(false); }}
        />
      ) : null}
    </Field>
  );
}

function DateScanSheet({ onClose, onDate }: { onClose: () => void; onDate: (date: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'off'>('loading');
  const [typed, setTyped] = useState('');
  const [read, setRead] = useState<string | null>(null);

  useEffect(() => {
    if (read || !video.current) return undefined;
    let stop: (() => void) | null = null;
    let gone = false;

    setState('loading');
    watchForDate(
      video.current,
      (date) => { navigator.vibrate?.(40); stop?.(); setRead(date); },
      () => setState('ready'),
    )
      .then((end) => { if (gone) end(); else stop = end; })
      .catch(() => { if (!gone) setState('off'); });

    return () => { gone = true; stop?.(); };
  }, [read]);

  const guess = read ?? findBestBefore(typed);

  return (
    <Sheet
      open
      onClose={onClose}
      title="MHD lesen"
      description="Das Datum ruhig in den Rahmen halten."
      footer={
        <div className="btn-row">
          <button type="button" className="btn" onClick={read ? () => setRead(null) : onClose}>
            {read ? 'Nochmal' : 'Abbrechen'}
          </button>
          <button type="button" className="btn btn--primary" disabled={!guess} onClick={() => guess && onDate(guess)}>
            {guess ? `${formatDate(guess)} übernehmen` : 'Übernehmen'}
          </button>
        </div>
      }
    >
      <div className="stack">
        {read ? (
          <p className="date-read" aria-live="polite">{formatDate(read)}</p>
        ) : (
          <div className="viewfinder viewfinder--date" hidden={state === 'off'}>
            <video ref={video} playsInline muted />
            <span className="viewfinder__frame" aria-hidden="true" />
            {state === 'loading' ? <span className="viewfinder__note">Wird vorbereitet …</span> : null}
          </div>
        )}
        {state === 'off' ? <p className="notice notice--warning">Die Kamera steht hier nicht zur Verfügung.</p> : null}

        {read ? null : (
          <Field
            label="Oder Datum eintippen"
            htmlFor="typed-date"
            hint="Zum Beispiel 120327 oder 12.3.27. iPhone: ins Feld tippen und „Text scannen“ wählen."
          >
            <input
              id="typed-date"
              className="input"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </Field>
        )}
      </div>
    </Sheet>
  );
}
