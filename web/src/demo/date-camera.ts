/** In einer eingebetteten Seite gibt kein Browser die Kamera frei. */
export async function watchForDate(): Promise<() => void> {
  throw new Error('Keine Kamera in der Demo');
}
