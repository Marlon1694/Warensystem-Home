import { findBestBefore } from './best-before';

/**
 * Liest das MHD aus dem Kamerabild. Die Zeichenerkennung läuft auf dem Gerät;
 * ihre Dateien liefert der eigene Server (siehe vite.config.ts), damit weder
 * Bild noch Anfrage das Heimnetz verlassen.
 */
export async function watchForDate(
  video: HTMLVideoElement,
  onDate: (iso: string) => void,
  onReady: () => void,
): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  });

  let stopped = false;
  let terminate: () => void = () => undefined;
  const stop = () => {
    stopped = true;
    stream.getTracks().forEach((track) => track.stop());
    terminate();
  };

  try {
    video.srcObject = stream;
    await video.play();

    const { createWorker, PSM } = await import('tesseract.js');
    const base = new URL(`${import.meta.env.BASE_URL}ocr`, window.location.href).href;
    const worker = await createWorker('eng', 1, {
      workerPath: `${base}/worker.min.js`,
      corePath: base,
      langPath: base,
      workerBlobURL: false,
    });
    terminate = () => void worker.terminate();
    if (stopped) terminate();
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      tessedit_char_whitelist: '0123456789./- ',
    });
    onReady();

    void (async () => {
      const canvas = document.createElement('canvas');
      let last: string | null = null;
      let round = 0;

      while (!stopped) {
        round += 1;
        // Blasser Druck braucht mal mehr, mal weniger Kontrast.
        drawFrame(video, canvas, round % 2 === 0);
        try {
          const { data } = await worker.recognize(canvas);
          const date = findBestBefore(data.text);
          // Erst zweimal dasselbe gilt – ein einzelnes Bild kann täuschen.
          if (date && date === last && !stopped) return onDate(date);
          last = date ?? last;
        } catch {
          if (stopped) return undefined;
        }
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      return undefined;
    })();
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}

/** Nur der Streifen im Rahmen, grau und gespreizt. */
function drawFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement, strong: boolean) {
  const { videoWidth, videoHeight, clientWidth, clientHeight } = video;
  if (!videoWidth || !clientWidth) return;

  // Das Bild füllt sein Feld (object-fit: cover), der Rahmen ist 84 × 30 %.
  const scale = Math.max(clientWidth / videoWidth, clientHeight / videoHeight);
  const width = (clientWidth * 0.84) / scale;
  const height = (clientHeight * 0.3) / scale;

  canvas.width = 900;
  canvas.height = Math.round((900 * height) / width);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return;
  context.drawImage(video, (videoWidth - width) / 2, (videoHeight - height) / 2, width, height, 0, 0, canvas.width, canvas.height);

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  const levels = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    const grey = (data[i]! * 77 + data[i + 1]! * 150 + data[i + 2]! * 29) >> 8;
    data[i] = grey;
    levels[grey]! += 1;
  }

  const share = (data.length / 4) * (strong ? 0.06 : 0.01);
  let low = 0;
  let high = 255;
  for (let sum = 0; low < 255 && (sum += levels[low]!) < share;) low += 1;
  for (let sum = 0; high > low && (sum += levels[high]!) < share;) high -= 1;
  const spread = Math.max(high - low, 1);

  // Heller Druck auf dunklem Grund wird umgekehrt.
  let bright = 0;
  for (let level = (low + high) >> 1; level < 256; level += 1) bright += levels[level]!;
  const invert = bright < data.length / 8;

  for (let i = 0; i < data.length; i += 4) {
    const value = Math.max(0, Math.min(255, ((data[i]! - low) * 255) / spread));
    const final = invert ? 255 - value : value;
    data[i] = final;
    data[i + 1] = final;
    data[i + 2] = final;
  }
  context.putImageData(image, 0, 0);
}
