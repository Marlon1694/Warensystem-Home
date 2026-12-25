import { draw } from './photo-codes';

/**
 * Gleicht Schatten und vergilbtes Papier aus: Jeder Punkt wird mit der
 * Helligkeit seiner Umgebung verglichen statt mit dem ganzen Bild.
 */
function flatten(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  const { width, height } = canvas;
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const grey = new Uint8Array(width * height);
  const sums = new Float64Array((width + 1) * (height + 1));

  for (let y = 0; y < height; y += 1) {
    let line = 0;
    for (let x = 0; x < width; x += 1) {
      const at = y * width + x;
      const value = (data[at * 4]! * 77 + data[at * 4 + 1]! * 150 + data[at * 4 + 2]! * 29) >> 8;
      grey[at] = value;
      line += value;
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1]! + line;
    }
  }

  const reach = Math.round(width / 40);
  for (let y = 0; y < height; y += 1) {
    const top = Math.max(0, y - reach);
    const bottom = Math.min(height, y + reach + 1);
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - reach);
      const right = Math.min(width, x + reach + 1);
      const sum = sums[bottom * (width + 1) + right]! - sums[top * (width + 1) + right]! - sums[bottom * (width + 1) + left]! + sums[top * (width + 1) + left]!;
      const ratio = grey[y * width + x]! / Math.max(1, sum / ((bottom - top) * (right - left)));
      const value = Math.max(0, Math.min(255, (ratio - 0.55) * 640));
      const at = (y * width + x) * 4;
      data[at] = value;
      data[at + 1] = value;
      data[at + 2] = value;
    }
  }
  context.putImageData(image, 0, 0);
}

/** Text eines Kassenbons. Die Erkennung läuft auf dem Gerät. */
export async function readReceipt(files: File[]): Promise<string> {
  const { createWorker, PSM } = await import('tesseract.js');
  const base = new URL(`${import.meta.env.BASE_URL}ocr`, window.location.href).href;
  const worker = await createWorker('deu', 1, { workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, workerBlobURL: false });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
    const pages = [];
    for (const file of files) {
      const canvas = await draw(file, 2600);
      flatten(canvas);
      const { data } = await worker.recognize(canvas, { rotateAuto: true });
      pages.push(data.text);
      canvas.width = 0;
    }
    return pages.join('\n');
  } finally {
    await worker.terminate();
  }
}
