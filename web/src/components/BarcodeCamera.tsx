import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { IconAlert } from './Icons';

/** Handelsübliche Strichcodes und die eigenen QR-Etiketten. */
export const SCAN_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.QR_CODE,
];

/** Kamera, die läuft, solange sie angezeigt wird, und einen Code meldet. */
export function BarcodeCamera({ onCode, skip = null }: {
  onCode: (code: string) => void;
  /** Eben Eingeräumtes liegt oft noch vor der Kamera – kurz übergehen. */
  skip?: string | null;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const report = useRef(onCode);
  report.current = onCode;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!window.isSecureContext) {
      setError('Die Kamera gibt es nur über https. Die Nummer lässt sich unten eintippen.');
      return undefined;
    }

    let done = false;
    const started = Date.now();
    let stop: () => void = () => undefined;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, SCAN_FORMATS);

    new BrowserMultiFormatReader(hints)
      .decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } } },
        video.current as HTMLVideoElement,
        (decoded, _error, controls) => {
          if (!decoded || done) return;
          if (decoded.getText() === skip && Date.now() - started < 4000) return;
          done = true;
          controls.stop();
          navigator.vibrate?.(40);
          report.current(decoded.getText());
        },
      )
      .then((controls) => { if (done) controls.stop(); else stop = () => controls.stop(); })
      .catch(() => { if (!done) setError('Die Kamera ließ sich nicht starten. Bitte den Zugriff im Browser erlauben.'); });

    return () => { done = true; stop(); };
    // Gilt für die ganze Laufzeit dieser Kamera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return <p className="notice notice--warning" role="alert"><IconAlert size={18} style={{ flex: 'none' }} /> {error}</p>;
  }
  return (
    <div className="viewfinder">
      <video ref={video} playsInline muted />
      <span className="viewfinder__frame" aria-hidden="true" />
    </div>
  );
}
