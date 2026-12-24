import { BarcodeFormat, EncodeHintType, QRCodeWriter } from '@zxing/library';

/** Etiketten verweisen auf die Artikelseite – das versteht auch die iPhone-Kamera. */
export const labelUrl = (productId: number) => `${window.location.origin}/artikel/${productId}`;

/** QR-Code als SVG-Pfad auf einem Raster aus Einheitsquadraten. */
export function qrPath(text: string): { size: number; path: string } {
  const matrix = new QRCodeWriter().encode(
    text, BarcodeFormat.QR_CODE, 0, 0, new Map<EncodeHintType, unknown>([[EncodeHintType.MARGIN, 0]]),
  );
  const size = matrix.getWidth();
  let path = '';
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) if (matrix.get(x, y)) path += `M${x} ${y}h1v1h-1z`;
  }
  return { size, path };
}
