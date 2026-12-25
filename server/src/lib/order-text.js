/**
 * Liest Artikel aus dem Text einer Bestellbestätigung – ohne Datenbank und ohne
 * Netz; die Browser-Demo nutzt dieselbe Datei.
 *
 * Jeder Händler schreibt anders: mal steht alles in einer Zeile, mal Name,
 * Gewicht, Menge und Preis untereinander. Deshalb zählt nicht die Form, sondern
 * der Hinweis: Eine Zeile ist ein Artikel, wenn Menge, Gewicht oder Preis dabei-
 * oder gleich darunter steht. Das Ergebnis ist ein Vorschlag, den ein Mensch prüft.
 */
import { matchLevel, readUnit } from './kitchen.js';

const round3 = (value) => Math.round((Number(value) + Number.EPSILON) * 1000) / 1000;
const number = (text) => Number(String(text).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));

export const MAX_ITEMS = 60;

/** Ab hier folgen nur noch Summen. */
const TOTALS = /^(zwischen|gesamt|end|waren|netto|brutto|rechnungs)?-?\s*(summe|betrag|wert|preis|total)\b.*\d|^(subtotal|gesamt|total)\b/i;
const NOISE = new RegExp([
  '(versand|liefer|porto|service|kühl)(kosten|gebühr|pauschale|art|adresse|datum|termin|anschrift|zeit|status|ung\\b)',
  'versand(?!\\w*fertig)', 'mwst|(?<!\\p{L})ust(?!\\p{L})|umsatzsteuer|mehrwertsteuer', 'rabatt|gutschein|coupon|ersparnis|guthaben|treuepunkt',
  '(bestell|kunden|rechnungs|auftrags|sendungs|vorgangs)-?\\s*(nr|nummer|datum|übersicht|bestätigung|status)', 'rechnung|zahlung|bezahl|paypal|klarna|kreditkarte|lastschrift|überweisung|(?<!\\p{L})(?:iban|bic)(?!\\p{L})',
  'vielen dank|(?<!\\p{L})hallo(?!\\p{L})|guten tag|^liebe[rs]?\\s|sehr geehrte|freundliche|grüße|dein team|ihr team|deine bestellung|ihre bestellung',
  'telefon|(?<!\\p{L})tel\\.|e-?mail|@|https?:|www\\.', 'straße|str\\.\\s*\\d|\\b\\d{5}\\s+[A-ZÄÖÜ]', 'impressum|datenschutz|agb\\b|widerruf|newsletter|konto\\b',
  '^(artikel|produkte?|bezeichnung|position|pos\\.?|menge|anzahl|preis|einzelpreis|gesamtpreis|warenkorb|bild|summe)(\\s+(artikel|produkt|bezeichnung|menge|anzahl|preis|einzelpreis|gesamtpreis|summe))*$',
].join('|'), 'iu');

const MEASURE = '(kg|kilo(?:gramm)?|g|gr|gramm|ml|cl|l|liter)';
const NUMBER = '(\\d+(?:[.,]\\d+)?)';
const PIECES = '(?:st(?:ü|ue)ck|stk|st)\\b\\.?';
const PRICE = /(-?\s?\d{1,4}(?:\.\d{3})?,\d{2}|\d{1,4}\.\d{2})\s*(?:€|eur\b)|(?:€|eur\b)\s*(\d{1,4}[.,]\d{2})/gi;

const isoDate = (day, month, year) => {
  const date = new Date(Date.UTC(year < 100 ? 2000 + year : year, month - 1, day));
  return date.getUTCMonth() === month - 1 ? date.toISOString().slice(0, 10) : null;
};

/** Zerlegt eine Zeile in das, was sich sicher deuten lässt, und den Rest als Name. */
function readLine(raw, ahead) {
  const found = { count: ahead, packed: false, prices: [], size: null, loose: null, bestBefore: null, name: '' };
  let text = ` ${raw} `;
  const take = (pattern, use) => {
    const match = pattern.exec(text);
    if (!match || use(match) === false) return false;
    text = `${text.slice(0, match.index)} \t ${text.slice(match.index + match[0].length)}`;
    return true;
  };

  take(/(?:mhd|haltbar bis|verbrauchen bis|verbrauch bis)\D{0,12}(\d{1,2})\.(\d{1,2})\.(\d{4}|\d\d)/i, (m) => { found.bestBefore = isoDate(+m[1], +m[2], +m[3]); });
  take(/\b(?:art(?:ikel)?\.?-?\s*(?:nr|nummer)|sku|ean|gtin|charge|los)\b\.?\s*:?\s*[\w-]+/i, () => true);
  // Grundpreise sagen nichts über die Bestellung: "25,98 €/kg", "(1 kg = 25,98 €)".
  take(/\(?\s*(?:grundpreis:?\s*)?(?:\d+\s*)?(?:kg|g|l|ml|liter)\s*=\s*\d+[.,]\d{2}\s*(?:€|eur)?\s*\)?/i, () => true);
  take(/\(?\s*(?:grundpreis:?\s*)?\d+[.,]\d{2}\s*(?:€|eur)?\s*(?:\/|pro|je)\s*(?:\d+\s*)?(?:kg|g|l|ml|liter)\b\s*\)?/i, () => true);

  text = text.replace(PRICE, (all, a, b) => { found.prices.push(number((a ?? b).replace(/\s/g, ''))); return ' \t '; });

  const counted = (m) => { const value = Number(m[1]); if (value < 1 || value > 99) return false; found.count = value; return true; };
  take(/\b(?:menge|anzahl|stückzahl|qty)\b\s*:?\s*(\d{1,2})\b(?![.,]\d)(?:\s*(?:x|×|stk\.?|stück))?/i, counted)
    || take(new RegExp(`^\\s*(\\d{1,2})\\s*(?:x|×|\\*)(?=\\s|\\d|$|[a-zäöü])(?!\\s*${NUMBER}\\s*${MEASURE}\\b)`, 'i'), counted)
    || take(/(?:^|\s)(?:x|×)\s*(\d{1,2})\s*$/i, counted)
    // "2 x 3,49 €": der Preis ist oben schon herausgenommen.
    || take(/(?<![\d,.])(\d{1,2})\s*(?:x|×)\s*(?=\t|$)/i, counted)
    // Eine Zahl allein in ihrer Tabellenspalte.
    || take(/\t\s*(\d{1,2})\s*(?=\t|$)/, counted);

  // Gebinde: "2 x 250 g" ist ohne eigene Menge die Menge selbst.
  take(new RegExp(`(?<![\\d,.])(\\d{1,2})\\s*(?:x|×)\\s*${NUMBER}\\s*${MEASURE}\\b`, 'i'), (m) => {
    const inner = Number(m[1]);
    found.size = { amount: number(m[2]) * (found.count === null ? 1 : inner), unit: m[3] };
    if (found.count === null) { found.count = inner; found.packed = true; }
  }) || take(new RegExp(`(?:\\b(?:ca|je|à|a)\\b\\.?\\s*)*(?<![\\d,.])${NUMBER}\\s*${MEASURE}\\b(?!\\s*%)`, 'i'), (m) => {
    // Vorn stehendes Gewicht ist lose Ware: "1,2 kg Rinderbraten".
    const front = !/[a-zäöü]{3}/i.test(text.slice(0, m.index)) && /[a-zäöü]{3}/i.test(text.slice(m.index + m[0].length));
    if (front && found.count === null) found.loose = { amount: number(m[1]), unit: m[2] };
    else found.size = { amount: number(m[1]), unit: m[2] };
  });

  if (found.count === null) take(new RegExp(`(?<![\\d,.])(\\d{1,2})\\s*${PIECES}`, 'i'), counted);
  else if (!found.size) {
    take(new RegExp(`(?<![\\d,.])(\\d{1,2})\\s*${PIECES}`, 'i'), (m) => { if (Number(m[1]) > 1) found.size = { amount: Number(m[1]), unit: 'Stk' }; });
  }

  // Eine Zahl allein in ihrer Spalte, am Anfang oder am Ende.
  const cells = text.split(/\t|\s{2,}|\|/).map((cell) => cell.trim()).filter((cell) => /[\p{L}\d]/u.test(cell));
  if (found.count === null && !found.loose) {
    const alone = cells.findIndex((cell) => /^\d{1,2}$/.test(cell) && Number(cell) > 0);
    if (alone >= 0) found.count = Number(cells.splice(alone, 1)[0]);
    else if (cells.length > 0) {
      const lead = /^(\d{1,2})\s+(?=\p{L}{3})/u.exec(cells[0]);
      if (lead && Number(lead[1]) > 0) { found.count = Number(lead[1]); cells[0] = cells[0].slice(lead[0].length); }
    }
  } else if (cells.length > 0) {
    // Die Menge steht schon fest, vorn steht also die Positionsnummer.
    cells[0] = cells[0].replace(/^\d{1,2}[.)]?\s+(?=\p{L}{3})/u, '');
  }

  found.name = cells.filter((cell) => /\p{L}{2}/u.test(cell)).join(' ')
    .replace(/\(\s*\)|\[\s*\]|\([^)]*$|^[^(]*\)/g, ' ')
    .replace(/\b(gewicht|nettogewicht|inhalt|füllmenge|packungsgröße|größe|variante|preis|stückpreis|einzelpreis|gesamt|ca)\b\.?\s*:?\s*$/i, '')
    .replace(/\s+([,;.])/g, '$1').replace(/[\s,;:–•*|/-]+$|^[\s,;:–•*|/.-]+/g, '').replace(/\s{2,}/g, ' ').slice(0, 160);
  if (!/\p{L}{3}/u.test(found.name)) found.name = '';
  return found;
}

function merge(item, line) {
  if (line.count !== null && item.packed && !line.packed) {
    // "2 x 180 g" war das Gebinde, die bestellte Menge kommt erst jetzt.
    item.size = { ...item.size, amount: item.size.amount * item.count };
    item.count = line.count;
    item.packed = false;
  } else if (line.count !== null && item.count === null) {
    item.count = line.count;
    item.packed = line.packed;
  }
  if (line.size && !item.size && !item.loose) item.size = line.size;
  if (line.loose && !item.size && !item.loose) item.size = line.loose;
  if (line.prices.length > 0 && item.prices.length === 0) item.prices = line.prices;
  if (line.bestBefore) item.bestBefore = line.bestBefore;
}

/** Zeilen ohne Anschrift, Zahlung und Grußformel – auch das Einzige, was an eine KI geht. */
export function usefulLines(text) {
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/\u00a0/g, ' ').trim();
    if (!line) { lines.push(''); continue; }
    if (TOTALS.test(line)) { lines.push(null); continue; }
    if (!NOISE.test(line) && !line.endsWith(':') && !/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(line)) lines.push(line);
  }
  return lines;
}

export function parseOrder(text) {
  const lines = usefulLines(text);
  const items = [];
  let current = null;
  let pending = null;
  let ahead = null;
  let gap = false;
  let stacked = false;
  const plain = [];

  const open = (line) => {
    current = { ...line };
    ahead = null;
    pending = null;
    items.push(current);
  };

  for (const raw of lines) {
    if (raw === null) { current = null; pending = null; ahead = null; continue; }
    if (raw === '') { gap = true; continue; }
    const line = readLine(raw, ahead);
    const evidence = line.count !== null || line.size || line.loose || line.prices.length > 0;

    if (line.name) {
      plain.push(line);
      if (evidence) open(line);
      // Unter dem Namen steht oft eine Beschreibung; der Absatz beginnt mit dem Namen.
      else if (!pending || gap) pending = line;
      gap = false;
      continue;
    }
    gap = false;
    if (!evidence && !line.bestBefore) continue;
    stacked = true;

    // "Rinderhack 500 g" ist mit seiner Beschreibung darunter noch nicht fertig.
    const unfinished = current && current.count === null && current.prices.length === 0;
    if (pending && !unfinished) { open(pending); merge(current, line); }
    else if (current && !(line.count !== null && current.count !== null && !current.packed)) { merge(current, line); pending = null; }
    else if (line.count !== null) { ahead = line.count; current = null; }
  }

  // Ein selbst getippter Zettel hat je Zeile einen Artikel und keine Preise.
  const isList = !stacked && !items.some((item) => item.prices.length > 0) && plain.length > 0 && plain.every((line) => line.name.length <= 50);
  return (isList ? plain : items).slice(0, MAX_ITEMS).map(finish);
}

const UNIT_NAMES = { kilo: 'kg', kilogramm: 'kg', gr: 'g', gramm: 'g', liter: 'l' };

function finish(item) {
  const unitOf = (raw) => UNIT_NAMES[raw.toLowerCase()] ?? (raw === 'Stk' ? raw : raw.toLowerCase());
  const base = { name: item.name, brand: null, barcode: null, best_before: item.bestBefore, category: null, storage: null };
  const count = item.count ?? 1;
  const max = Math.max(0, ...item.prices.filter((price) => price > 0));
  // Steht nur ein Preis da, ist er bei mehreren Packungen mal so, mal so gemeint.
  const price = max > 0 && (count === 1 || item.prices.length > 1) ? max : null;

  if (item.loose) {
    const unit = unitOf(item.loose.unit);
    return { ...base, ...(unit === 'cl' ? { quantity: item.loose.amount * 10, unit: 'ml' } : { quantity: item.loose.amount, unit }), content_amount: null, content_unit: null, price };
  }
  return { ...base, quantity: count, unit: item.size ? 'Pck' : 'Stk', ...content(item.size?.amount, item.size && unitOf(item.size.unit)), price };
}

/** Inhalt einer Packung, wie der Artikel ihn speichert: g, ml oder Stk. */
export function content(amount, unit) {
  if (!(Number(amount) > 0)) return { content_amount: null, content_unit: null };
  if (unit === 'Stk') return { content_amount: Number(amount), content_unit: 'Stk' };
  const read = readUnit(unit);
  if (read.kind !== 'mass' && read.kind !== 'volume') return { content_amount: null, content_unit: null };
  return { content_amount: round3(amount * read.factor), content_unit: read.kind === 'mass' ? 'g' : 'ml' };
}

export const sourceKey = (name) => String(name ?? '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 160);

/**
 * Sucht den passenden eigenen Artikel und rechnet die Menge in dessen Einheit
 * um: "2 × Rinderhack 500 g" sind bei einem Artikel in Gramm 1000.
 */
export function assign(raw, products, known = new Map()) {
  // Der ursprüngliche Wortlaut, damit eine Zuordnung beim nächsten Mal gilt.
  const item = { ...raw, source: raw.source ?? raw.name };
  const learned = products.find((product) => product.id === known.get(sourceKey(item.source)));
  if (learned && !item.barcode) return { ...item, product_id: learned.id, sure: true, ...convert(item, learned) };

  let best = null;
  let level = 0;
  for (const product of products) {
    const score = item.barcode && product.barcode === item.barcode ? 4 : matchLevel(item.name, product.name);
    if (score > level) { best = product; level = score; }
  }
  if (!best) return { ...item, product_id: null, sure: true };
  // Nur ein sicherer Treffer wird vorausgewählt, ein ungefährer nur vorgeschlagen.
  if (level < 2) return { ...item, product_id: null, maybe_id: best.id, maybe_quantity: convert(item, best).quantity, sure: false };
  return { ...item, product_id: best.id, sure: true, ...convert(item, best) };
}

export function convert(item, product) {
  const own = readUnit(product.unit);
  const measured = own.kind === 'mass' || own.kind === 'volume';
  const from = readUnit(item.unit);
  const total = from.kind === 'mass' || from.kind === 'volume'
    ? item.quantity * from.factor
    : item.content_amount && item.content_unit !== 'Stk' ? item.quantity * item.content_amount : null;

  if (measured) {
    if (total !== null) return { quantity: round3(total / own.factor), unit: product.unit };
    // Ohne Gewicht gilt die übliche Packung des Artikels; sonst muss jemand hinsehen.
    if (product.package_size) return { quantity: round3(item.quantity * product.package_size), unit: product.unit };
    return { quantity: item.quantity, unit: product.unit, sure: false };
  }
  if (total !== null && product.content_amount && product.content_unit !== 'Stk') {
    return { quantity: Math.max(1, Math.round(total / product.content_amount)), unit: product.unit };
  }
  if (from.kind === 'mass' || from.kind === 'volume') return { quantity: 1, unit: product.unit, sure: false };
  return { quantity: item.quantity, unit: product.unit };
}
