/** Die Demo wertet keine Fotos aus: erst zeigt sie einen Bon, dann Packungen, und so weiter. */
let turn = 0;

export interface SeenCode { code: string; count: number }

const PACKS: SeenCode[] = [
  { code: '4008452010002', count: 2 },
  { code: '4311501044179', count: 1 },
  { code: '4337256128773', count: 3 },
];

export async function readCodes(_files: File[]): Promise<SeenCode[]> {
  turn += 1;
  return turn % 2 === 1 ? [] : PACKS;
}

export const toUpload = async (_file: File) => ({ type: 'image/jpeg', data: 'AAAA' });
