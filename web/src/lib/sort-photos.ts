import { readCodes, type SeenCode } from './photo-codes';
import { readPages } from './receipt-ocr';
// @ts-expect-error JavaScript ohne Typangaben
import { parseReceipt } from '../../../server/src/lib/receipt-text.js';

export interface Sorted {
  codes: SeenCode[];
  /** Text aller Bon-Fotos in der Reihenfolge der Auswahl. */
  receipt: string;
  /** Fotos, auf denen weder das eine noch das andere war. */
  blank: number;
}

/** So viele Zeilen mit Preis hat keine Verpackung. */
const RECEIPT_ROWS = 2;

/**
 * Entscheidet je Foto, ob es Packungen oder einen Kassenbon zeigt. Barcodes
 * gehen schnell und werden zuerst gesucht. Auch auf manchen Bons steht einer:
 * Bei nur einem Code wird deshalb zusätzlich nach Preiszeilen gesehen.
 * Liest Gemini mit, übernimmt es die Bons; hier fallen dann nur deren Codes weg.
 */
export async function sortPhotos(files: File[], withAi: boolean): Promise<Sorted> {
  const found: SeenCode[][] = [];
  for (const file of files) found.push(await readCodes([file]));

  const unclear = files.map((_, index) => index).filter((index) => {
    const codes = found[index]!;
    return (codes.length === 0 && !withAi) || (codes.length === 1 && codes[0]!.count === 1);
  });
  const pages = unclear.length > 0 ? await readPages(unclear.map((index) => files[index]!)) : [];

  const receipt: string[] = [];
  let blank = 0;
  unclear.forEach((index, position) => {
    const text = pages[position] ?? '';
    const rows = parseReceipt(text).items.length;
    const alone = found[index]!.length === 0;
    if (rows >= RECEIPT_ROWS || (alone && rows > 0)) {
      receipt.push(text);
      // Der Code gehört zum Bon, nicht zu einer Ware.
      found[index] = [];
    } else if (alone) blank += 1;
  });

  // Dieselbe Packung ist oft auf mehreren Fotos; gezählt wird je Foto.
  const total = new Map<string, number>();
  for (const { code, count } of found.flat()) total.set(code, Math.max(total.get(code) ?? 0, count));
  return { codes: [...total].map(([code, count]) => ({ code, count })), receipt: withAi ? '' : receipt.join('\n'), blank };
}
