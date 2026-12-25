/**
 * Liest Artikel aus dem erkannten Text eines Kassenbons. Fester Halt sind die
 * Preise am Zeilenende; Mengenzeilen ("2 Stk x 1,29") stehen je nach Markt über
 * oder unter dem Artikel und werden über das Rechenergebnis zugeordnet.
 */
import { MAX_ITEMS, content } from './order-text.js';

const PRICE = /(?<![\d,.])(-\s?)?(\d{1,3})\s?[.,]\s?(\d{2})\s?(-)?(?:\s?(?:€|eur))?(?:\s*[*]?\s*[a-z0-9]{1,2}(?:\s?[*]\s?\d)?)?\s*[*]?\s*$/i;
const END = /^\W*(zwischen|gesamt)?-?\s*(summe|total|zu zahlen|gesamtbetrag|gesamt|endbetrag|zahlbetrag|betrag)(?!\p{L})/iu;
const SKIP = /pfand|leergut|einweg|mehrweg|rabatt|coupon|gutschein|nachlass|ersparnis|aktion\b|payback|bonus|tragetasche|tragetüte|papiert(asche|üte)|einkaufst|mwst|steuer|gegeben|rückgeld|visa|mastercard|girocard|kartenzahlung|\bbar\b|\beur\s*$|storno/i;

/** Gängige Kürzel; der Rest lässt sich beim Prüfen ergänzen und wird gemerkt. */
const SHORT = [
  [/\bvollm\b\.?/i, 'Vollmilch'], [/\bhackfl\b\.?/i, 'Hackfleisch'], [/\bhä\.?\s?brust/i, 'Hähnchenbrust'], [/\bhähn\b\.?/i, 'Hähnchen'],
  [/\bjogh?\b\.?/i, 'Joghurt'], [/\bkart\b\.?/i, 'Kartoffeln'], [/\btom\b\.?/i, 'Tomaten'], [/\bschok\b\.?/i, 'Schokolade'],
  [/\bgem\b\.?/i, 'gemischt'], [/\bfr\b\.?/i, 'frisch'], [/\bger\b\.?/i, 'gerieben'], [/\bmin\.?\s?wasser/i, 'Mineralwasser'], [/\bsch\.?\s?schnitzel/i, 'Schweineschnitzel'],
];

const cents = (match) => Number(match[2]) * 100 + Number(match[3]);
const number = (text) => Number(text.replace(',', '.'));

function tidy(raw) {
  let name = raw.replace(/^[\s\d.,*#:|-]*(?=\p{L})/u, '').replace(/[\s.,*#:|_~=-]+$/, '').replace(/\s{2,}/g, ' ');
  // Nur aus Großbuchstaben liest sich eine Liste schlecht.
  if (name === name.toUpperCase()) name = name.toLowerCase().replace(/(^|[\s./-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
  for (const [pattern, full] of SHORT) name = name.replace(pattern, full);
  return name.trim().slice(0, 160);
}

/** "2 Stk x 1,29", "2 x 1,29", "0,456 kg x 3,29 EUR/kg" */
function readAmount(line) {
  const weight = /(\d{1,2}[.,]\d{3})\s*(kg|k9|ka)\b/i.exec(line);
  if (weight) {
    const each = /[x×*]\s*(\d{1,3}[.,]\d{2})/i.exec(line.slice(weight.index));
    return { quantity: number(weight[1]), unit: 'kg', total: each ? Math.round(number(weight[1]) * number(each[1]) * 100) : null, at: weight.index };
  }
  const pieces = /(?<![\d.,])(\d{1,2})\s*(?:st(?:k|ück)?\.?)?\s*[x×*]\s*(\d{1,3}[.,]\d{2})(?!\d)/i.exec(line);
  if (pieces) return { quantity: Number(pieces[1]), unit: 'Stk', total: Math.round(Number(pieces[1]) * number(pieces[2]) * 100), at: pieces.index };
  // Lidl schreibt "Joghurt 0,49 x 3   1,47 A".
  const turned = /(\d{1,3}[.,]\d{2})\s*[x×*]\s*(\d{1,2})(?![\d.,])/i.exec(line);
  if (turned) return { quantity: Number(turned[2]), unit: 'Stk', total: Math.round(Number(turned[2]) * number(turned[1]) * 100), at: turned.index };
  return null;
}

/** Kaufdatum, damit geschätzte Haltbarkeiten ab dem Einkauf zählen. */
export function receiptDate(text, today = new Date().toISOString().slice(0, 10)) {
  for (const [, day, month, year] of String(text).matchAll(/(?<!\d)(\d{2})\s?\.\s?(\d{2})\s?\.\s?(20\d\d|\d\d)(?!\d)/g)) {
    const iso = `${year.length === 2 ? `20${year}` : year}-${month}-${day}`;
    const age = (Date.parse(today) - Date.parse(iso)) / 86_400_000;
    // Ein verlesenes Datum soll nichts verschieben.
    if (age >= 0 && age <= 60) return iso;
  }
  return null;
}

export function parseReceipt(text) {
  const items = [];
  let ahead = null;
  let total = null;
  let sum = 0;
  /** Passt die Mengenzeile nach keiner Seite, gehört sie zum Artikel darüber. */
  const settle = () => {
    if (ahead?.last && !ahead.last.fixed) Object.assign(ahead.last, { amount: ahead, fixed: true });
    ahead = null;
  };

  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/[\u00a0\t]/g, ' ')
      // Papierränder liest die Zeichenerkennung als Striche und Klammern.
      .replace(/^[\s|\]\[{}()!;:_~'"]+|[\s|\]\[{}()!;:_~'"]+$/g, '');
    if (!line) continue;
    if (END.test(line)) {
      const match = PRICE.exec(line);
      if (items.length > 0 && match) { total = cents(match); break; }
      continue;
    }

    const amount = readAmount(line);
    const priced = PRICE.exec(line);
    const head = line.slice(0, Math.min(amount?.at ?? line.length, priced?.index ?? line.length));
    const name = tidy(head);
    const named = /\p{L}{3}/u.test(name);

    if (!named) {
      if (!amount) continue;
      const last = items.at(-1);
      const fits = last && !last.fixed && (amount.total === null || Math.abs(last.cents - amount.total) <= 1);
      if (fits) Object.assign(last, { amount, fixed: true });
      else { settle(); ahead = { ...amount, last }; }
      continue;
    }
    if (!priced) continue;

    const price = cents(priced);
    const minus = Boolean(priced[1] || priced[4]);
    sum += minus ? -price : price;
    if (minus || SKIP.test(name)) { settle(); continue; }

    const before = ahead && (ahead.total === null || Math.abs(ahead.total - price) <= 1) ? ahead : null;
    if (before) ahead = null;
    else settle();
    items.push({ name, cents: price, amount: amount ?? before, fixed: Boolean(amount ?? before) });
  }
  settle();

  const read = items.slice(0, MAX_ITEMS).map(({ name, cents: price, amount }) => {
    const size = /\s*(?<![\d,.])(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\b\.?/i.exec(name);
    const inside = size && amount?.unit !== 'kg' ? content(number(size[1]), size[2].toLowerCase() === 'cl' ? 'cl' : size[2].toLowerCase()) : content();
    return {
      name: inside.content_amount ? (name.slice(0, size.index) + name.slice(size.index + size[0].length)).trim() || name : name,
      brand: null, barcode: null, best_before: null, category: null, storage: null,
      quantity: amount?.quantity ?? 1,
      unit: amount?.unit === 'kg' ? 'kg' : inside.content_amount ? 'Pck' : 'Stk',
      ...inside,
      price: price > 0 ? price / 100 : null,
    };
  });
  // Die Probe: Stimmt die Summe, ist nichts durchgerutscht.
  return { items: read, check: total === null ? null : { total: total / 100, read: sum / 100 } };
}
