/** Artikelnummer eines eigenen Etiketts; null bei gewöhnlichen Strichcodes. */
export function productFromLabel(code: string): number | null {
  const match = /^https?:\/\/[^/]+\/artikel\/(\d+)$/.exec(code.trim());
  return match ? Number(match[1]) : null;
}
