import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

/** Vom eigenen Server statt aus dem Internet. */
prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });

export interface SeenCode { code: string; count: number }

type Picture = { source: CanvasImageSource; width: number; height: number; close: () => void };

/** Manche Bilder (etwa HEIC vom iPhone) öffnet der Browser nur als normales Bild. */
async function open(file: File): Promise<Picture> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      throw new Error(`Das Bild „${file.name}“ lässt sich nicht öffnen. Ein Bildschirmfoto davon oder ein neues Foto geht meistens.`);
    }
  }
}

/** Verkleinert ein Foto und dreht es so, wie es aufgenommen wurde. */
export async function draw(file: File, longest: number): Promise<HTMLCanvasElement> {
  const image = await open(file);
  const scale = Math.min(1, longest / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  (canvas.getContext('2d') as CanvasRenderingContext2D).drawImage(image.source, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

interface Spot { code: string; x: number; y: number; size: number }

/**
 * Strichcodes werden zeilenweise gelesen, stark gekippte dabei übersehen. Das
 * Foto wird deshalb auch gedreht gelesen; 90 Grad probiert die Bibliothek selbst.
 */
const ANGLES = [0, 22, 45, 67];

async function spotsIn(photo: HTMLCanvasElement, degrees: number): Promise<Spot[]> {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(photo.width * cos + photo.height * sin);
  canvas.height = Math.round(photo.width * sin + photo.height * cos);
  const context = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(angle);
  context.drawImage(photo, -photo.width / 2, -photo.height / 2);

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const found = await readBarcodes(pixels, {
    formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, tryRotate: true, maxNumberOfSymbols: 40,
  });
  const middle = { x: canvas.width / 2, y: canvas.height / 2 };
  canvas.width = 0;

  return found.filter((entry) => entry.isValid).map(({ text, position }) => {
    const { topLeft: a, topRight: b, bottomRight: c, bottomLeft: d } = position;
    const x = (a.x + b.x + c.x + d.x) / 4 - middle.x;
    const y = (a.y + b.y + c.y + d.y) / 4 - middle.y;
    // Zurückgedreht, damit derselbe Aufdruck in jeder Lage dieselbe Stelle hat.
    return { code: text, x: x * cos + y * sin, y: y * cos - x * sin, size: Math.max(Math.hypot(a.x - c.x, a.y - c.y), Math.hypot(b.x - d.x, b.y - d.y)) };
  });
}

/** Liest alle Strichcodes. Die Fotos bleiben auf dem Gerät. */
export async function readCodes(files: File[]): Promise<SeenCode[]> {
  const total = new Map<string, number>();

  for (const file of files) {
    // Gedreht und quadratisch bleibt das unter der Flächengrenze von iOS.
    const photo = await draw(file, 2800);
    const seen: Spot[] = [];
    for (const degrees of ANGLES) {
      for (const spot of await spotsIn(photo, degrees)) {
        const same = seen.some((other) => other.code === spot.code
          && Math.hypot(other.x - spot.x, other.y - spot.y) < Math.max(other.size, spot.size) * 0.6);
        if (!same) seen.push(spot);
      }
    }
    photo.width = 0;

    // Dieselbe Packung ist oft auf mehreren Fotos; gezählt wird je Foto.
    for (const code of new Set(seen.map((spot) => spot.code))) {
      total.set(code, Math.max(total.get(code) ?? 0, seen.filter((spot) => spot.code === code).length));
    }
  }
  return [...total].map(([code, count]) => ({ code, count }));
}

/** Klein genug zum Verschicken, groß genug, um Etiketten zu lesen. */
export async function toUpload(file: File): Promise<{ type: string; data: string }> {
  const canvas = await draw(file, 1800);
  const data = canvas.toDataURL('image/jpeg', 0.82).split(',')[1] ?? '';
  canvas.width = 0;
  return { type: 'image/jpeg', data };
}
