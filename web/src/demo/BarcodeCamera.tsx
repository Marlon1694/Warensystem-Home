const SAMPLES = [
  { code: '4008452010002', label: 'Vollmilch' },
  { code: '4311501044179', label: 'Neuer Artikel' },
];

/** Statt der Kamera: zwei Packungen zum Antippen. */
export function BarcodeCamera({ onCode }: { onCode: (code: string) => void; skip?: string | null }) {
  return (
    <div className="notice notice--info" style={{ flexDirection: 'column' }}>
      <p>Auf deinem Server steht hier das Kamerabild. In der Demo „scannst“ du durch Antippen:</p>
      <div className="btn-row" style={{ width: '100%' }}>
        {SAMPLES.map((sample) => (
          <button key={sample.code} type="button" className="btn" onClick={() => onCode(sample.code)}>{sample.label}</button>
        ))}
      </div>
    </div>
  );
}
