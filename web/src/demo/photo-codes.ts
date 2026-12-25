/** Die Demo wertet keine Fotos aus, sondern zeigt ein Beispiel. */
export interface SeenCode { code: string; count: number }

export const readCodes = async (_files: File[]): Promise<SeenCode[]> => [
  { code: '4008452010002', count: 2 },
  { code: '4311501044179', count: 1 },
  { code: '4337256128773', count: 3 },
];

export const toUpload = async (_file: File) => ({ type: 'image/jpeg', data: 'AAAA' });
