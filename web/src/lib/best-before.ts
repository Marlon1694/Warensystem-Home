/**
 * Findet ein Mindesthaltbarkeitsdatum in frei geschriebenem oder von der
 * Kamera gelesenem Text. Auf Verpackungen stehen daneben Uhrzeit und
 * Chargennummer – deshalb zählt nur, was als Datum plausibel ist.
 */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
const SPELLED: Record<string, number> = { mrz: 3, mär: 3, mae: 3, may: 5, oct: 10, dec: 12 };

function iso(year: number, month: number, day: number, now: Date): string | null {
  const full = year < 100 ? 2000 + year : year;
  const date = new Date(Date.UTC(full, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;

  // Ein Jahr zurück bis zwölf Jahre voraus; alles andere ist ein Lesefehler.
  const years = (date.getTime() - now.getTime()) / 31_557_600_000;
  return years > -1 && years < 12 ? date.toISOString().slice(0, 10) : null;
}

const lastDay = (year: number, month: number) => new Date(Date.UTC(year < 100 ? 2000 + year : year, month, 0)).getUTCDate();

export function findBestBefore(text: string, now = new Date()): string | null {
  const clean = text
    .toLowerCase()
    // Häufige Verwechslungen, aber nur neben Ziffern.
    .replace(/(?<=\d)[o]|[o](?=\d)/g, '0')
    .replace(/(?<=\d)[il|]|[il|](?=\d)/g, '1');

  const found: Array<string | null> = [];
  const collect = (pattern: RegExp, read: (parts: string[]) => string | null) => {
    for (const match of clean.matchAll(pattern)) found.push(read(match.slice(1)));
  };

  collect(/(?<!\d)(20\d\d)\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})(?!\d)/g, ([y, m, d]) => iso(+y!, +m!, +d!, now));
  collect(/(?<!\d)(\d{1,2})\s*[-./,]\s*(\d{1,2})\s*[-./,]\s*(20\d\d|\d\d)(?!\d)/g, ([d, m, y]) => iso(+y!, +m!, +d!, now));
  collect(/(?<![\d:.])(\d{1,2})[ .]+(\d{1,2})[ .]+(20\d\d|\d\d)(?![\d:])/g, ([d, m, y]) => iso(+y!, +m!, +d!, now));
  collect(/(?<!\d)(\d{1,2})?[ .]*([a-zä]{3})[a-z]*[ .]*(20\d\d|\d\d)(?!\d)/g, ([d, name, y]) => {
    const month = SPELLED[name!] ?? MONTHS.indexOf(name!) + 1;
    return month ? iso(+y!, month, d ? +d : lastDay(+y!, month), now) : null;
  });
  // Ohne Tag gilt der letzte des Monats.
  collect(/(?<![\d./-])(\d{1,2})\s*[-./]\s*(20\d\d)(?!\d)/g, ([m, y]) => iso(+y!, +m!, lastDay(+y!, +m!), now));
  collect(/(?<![\d.])(\d\d)(\d\d)(20\d\d|\d\d)(?![\d.])/g, ([d, m, y]) => iso(+y!, +m!, +d!, now));
  collect(/^\s*(\d{1,2})\s*[-./]\s*(\d\d)\s*$/g, ([m, y]) => iso(+y!, +m!, lastDay(+y!, +m!), now));

  return found.find((value) => value !== null) ?? null;
}
