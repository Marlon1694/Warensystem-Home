/**
 * Küchenlogik ohne Datenbank und ohne Netz: Welche Rezeptzutat entspricht
 * welchem Artikel, und reicht der Bestand? Die Browser-Demo nutzt dieselbe
 * Datei, damit sie sich nicht anders verhält als das echte System.
 *
 * Leitlinie: lieber nachfragen als falsch zuordnen. "Milch" und "Vollmilch"
 * sind sicher dasselbe, "Milch" und "Kokosmilch" nicht.
 */

const round3 = (value) => Math.round((Number(value) + Number.EPSILON) * 1000) / 1000;

/* Namen ------------------------------------------------------------------ */

export function norm(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

/** Unregelmäßige Mehrzahl und gleichbedeutende Namen. */
const SAME = {
  eier: 'ei', eiern: 'ei', aepfel: 'apfel', aepfeln: 'apfel',
  moehre: 'karotte', moehren: 'karotte', mohrruebe: 'karotte', mohrrueben: 'karotte',
  porree: 'lauch', rahm: 'sahne', schlagsahne: 'sahne', schlagrahm: 'sahne', jogurt: 'joghurt',
  semmelbroesel: 'paniermehl', gehacktes: 'hackfleisch', erdaepfel: 'kartoffel',
};

/** Zusätze, die am Lebensmittel nichts ändern. */
const NEUTRAL = new Set((
  'bio frisch frische frischer frisches natur mild gesaeuert streichzart fettarm laktosefrei ' +
  'typ type gross grosse klein kleine reif reife ganz ganze g kg ml l stk pck x xl m s fett i tr ' +
  'und oder in mit aus zum nach geschmack bedarf etwas haltbar haltbare'
).split(' '));

/** Vorsilben, bei denen die Grundzutat dieselbe bleibt: Vollmilch ist Milch. */
const NEUTRAL_PREFIX = ['voll', 'frisch', 'bio', 'natur', 'land', 'weide', 'speise', 'tafel', 'jod',
  'haus', 'h', 'weizen', 'kristall', 'heu', 'mager'];

function stem(word) {
  const known = SAME[word] ?? word;
  if (known.length <= 4) return known;
  if (known.endsWith('en')) return known.slice(0, -2);
  if (/[elr]n$/.test(known)) return known.slice(0, -1);
  if (known.endsWith('e')) return known.slice(0, -1);
  return known;
}

function words(text) {
  const all = norm(text).split(' ').filter(Boolean);
  const kept = all.filter((word) => !NEUTRAL.has(word));
  return (kept.length > 0 ? kept : all).map(stem);
}

/** "vollmilch" → "milch", wenn nur eine neutrale Vorsilbe dazwischensteht. */
function neutralCompound(long, short) {
  if (short.length < 3 || !long.endsWith(short)) return false;
  return NEUTRAL_PREFIX.includes(long.slice(0, -short.length));
}

/**
 * 3 = gleicher Name, 2 = sicher dasselbe, 1 = könnte passen (nachfragen),
 * 0 = etwas anderes.
 */
export function matchLevel(food, product) {
  const a = words(food);
  const b = words(product);
  if (a.length === 0 || b.length === 0) return 0;
  if (norm(food) === norm(product)) return 3;

  if (a.length === b.length && a.every((word) => b.includes(word))) return 2;
  if (a.length === 1 && b.length === 1 && (neutralCompound(b[0], a[0]) || neutralCompound(a[0], b[0]))) return 2;

  const contains = (outer, inner) => inner.every((word) =>
    outer.some((other) => other === word || (word.length >= 4 && other.endsWith(word))));
  return contains(b, a) || contains(a, b) ? 1 : 0;
}

/* Einheiten --------------------------------------------------------------- */

const UNITS = {
  mass: { g: 1, gramm: 1, gram: 1, grams: 1, gr: 1, kg: 1000, kilogramm: 1000, kilogram: 1000, kilo: 1000, mg: 0.001, milligramm: 0.001 },
  volume: {
    ml: 1, milliliter: 1, l: 1000, liter: 1000, cl: 10, zentiliter: 10, dl: 100, deziliter: 100,
    el: 15, essloeffel: 15, tablespoon: 15, tbsp: 15, tl: 5, teeloeffel: 5, teaspoon: 5, tsp: 5,
    tasse: 240, tassen: 240, cup: 240, cups: 240,
  },
  count: {
    '': 'stk', stk: 'stk', st: 'stk', stueck: 'stk', stuecke: 'stk', piece: 'stk', pieces: 'stk',
    dose: 'dose', dosen: 'dose', can: 'dose', glas: 'glas', glaeser: 'glas', flasche: 'flasche', flaschen: 'flasche',
    pck: 'pck', pkg: 'pck', pack: 'pck', packung: 'pck', packungen: 'pck', paeckchen: 'pck', packet: 'pck',
    beutel: 'pck', becher: 'pck', tuete: 'pck', portion: 'portion', portionen: 'portion',
  },
};

/** Mengen, die am Bestand nicht messbar sind. */
const TRACES = new Set(['prise', 'prisen', 'pinch', 'msp', 'messerspitze', 'spritzer', 'schuss', 'dash', 'splash']);

export function readUnit(name) {
  const key = norm(name).replace(/ /g, '');
  if (TRACES.has(key)) return { kind: 'trace' };
  if (key in UNITS.mass) return { kind: 'mass', factor: UNITS.mass[key] };
  if (key in UNITS.volume) return { kind: 'volume', factor: UNITS.volume[key] };
  if (key in UNITS.count) return { kind: 'count', what: UNITS.count[key] };
  return { kind: 'other' };
}

/** Durchschnittsgewicht eines Stücks in Gramm, für "3 Zwiebeln" aus dem Kilonetz. */
const PIECE_GRAMS = {
  zwiebel: 100, kartoffel: 120, karott: 80, tomat: 100, apfel: 180, paprika: 160, zitron: 100,
  zucchini: 200, gurk: 400, banan: 120, ei: 60, orang: 200, birn: 180, lauch: 200, aubergin: 300,
};

function pieceGrams(food) {
  const list = words(food);
  return list.length === 1 ? PIECE_GRAMS[list[0]] ?? null : null;
}

/**
 * Rechnet eine Rezeptmenge in die Einheit des Artikels um.
 * quantity = null heißt: nicht umrechenbar, die Oberfläche fragt nach.
 */
export function toProductUnit(quantity, unitName, product, foodName) {
  const unit = readUnit(unitName);
  const own = readUnit(product.unit);
  if (unit.kind === 'trace') return { quantity: 0, approx: false };
  if (!quantity || quantity <= 0 || unit.kind === 'other') return { quantity: null, approx: false };

  const measured = (kind) => kind === 'mass' || kind === 'volume';

  if (measured(unit.kind) && measured(own.kind)) {
    // Ein Milliliter wird als ein Gramm gerechnet – für Küchenzwecke genau genug.
    return { quantity: round3((quantity * unit.factor) / own.factor), approx: unit.kind !== own.kind };
  }

  const content = Number(product.content_amount) > 0 ? readUnit(product.content_unit) : null;

  if (measured(unit.kind)) {
    if (!content || !measured(content.kind)) return { quantity: null, approx: false };
    return {
      quantity: round3((quantity * unit.factor) / (product.content_amount * content.factor)),
      approx: unit.kind !== content.kind,
    };
  }

  // Ab hier zählt das Rezept Stücke oder Packungen.
  if (measured(own.kind)) {
    const grams = unit.what === 'stk' ? pieceGrams(foodName) : null;
    return grams
      ? { quantity: round3((quantity * grams) / own.factor), approx: true }
      : { quantity: null, approx: false };
  }

  if (unit.what === own.what || own.what === 'stk') return { quantity: round3(quantity), approx: false };
  // "2 Eier" aus einer Packung mit zehn Stück.
  if (unit.what === 'stk' && content?.kind === 'count') {
    return { quantity: round3(quantity / product.content_amount), approx: false };
  }
  return { quantity: null, approx: false };
}

/* Zutaten gegen den Bestand ------------------------------------------------ */

/** Was in jeder Küche steht und niemand als Vorrat erfasst. */
const STAPLES = ['wasser', 'salz', 'pfeffer', 'leitungswasser', 'salz und pfeffer'];

/** Löffelmengen braucht niemand nachzumessen: ist die Flasche da, reicht es. */
const SPOONS = new Set(['el', 'essloeffel', 'tablespoon', 'tbsp', 'tl', 'teeloeffel', 'teaspoon', 'tsp', 'zehe', 'zehen', 'bund', 'zweig', 'zweige', 'blatt', 'blaetter']);

/** Eine Mealie-Zutat auf das Nötige reduziert; null bei Zwischenüberschriften. */
export function readIngredient(raw, householdSlug, scale = 1) {
  const text = String(raw.note || raw.display || raw.originalText || '').trim();
  if (!raw.food && !text) return null;

  const name = raw.food?.name ?? text.replace(/^[\d.,/½¼¾\s-]+/, '').trim();
  return {
    key: raw.food ? `f:${raw.food.id}` : `n:${norm(text)}`,
    food_id: raw.food?.id ?? null,
    name,
    names: raw.food
      ? [raw.food.name, raw.food.pluralName, ...(raw.food.aliases ?? []).map((alias) => alias.name)].filter(Boolean)
      : [name],
    note: raw.food ? raw.note || null : null,
    quantity: raw.food ? round3((raw.quantity ?? 0) * scale) : 0,
    unit: raw.unit?.name ?? '',
    unit_label: raw.unit?.abbreviation || raw.unit?.name || '',
    unit_id: raw.unit?.id ?? null,
    always: Boolean(householdSlug && raw.food?.householdsWithIngredientFood?.includes(householdSlug)),
  };
}

/** Fasst gleiche Zutaten mehrerer Rezepte zusammen. */
export function mergeIngredients(list) {
  const merged = new Map();
  for (const entry of list) {
    const id = `${entry.key}|${norm(entry.unit)}`;
    const known = merged.get(id);
    if (known) {
      known.quantity = round3(known.quantity + entry.quantity);
      if (entry.recipe && !known.recipes.includes(entry.recipe)) known.recipes.push(entry.recipe);
    } else {
      merged.set(id, { ...entry, id, recipes: entry.recipe ? [entry.recipe] : [] });
    }
  }
  return [...merged.values()];
}

function findProduct(entry, products, links) {
  const link = links.get(entry.key);
  if (link?.mode === 'always') return { always: true };
  if (link?.mode === 'none') return { product: null, suggestions: [] };
  if (link?.product_id) {
    const product = products.find((row) => row.id === link.product_id);
    if (product) return { product, linked: true };
  }

  const scored = products
    .map((product) => ({ product, level: Math.max(...entry.names.map((name) => matchLevel(name, product.name))) }))
    .filter((row) => row.level > 0)
    .sort((a, b) =>
      b.level - a.level
      || Number(b.product.total_quantity > 0) - Number(a.product.total_quantity > 0)
      || String(a.product.next_best_before ?? '9').localeCompare(String(b.product.next_best_before ?? '9')));

  // Von zwei sicheren Treffern zählt der, von dem etwas da ist.
  const sure = scored.filter((row) => row.level >= 2);
  const best = sure.find((row) => row.product.total_quantity > 0) ?? sure[0];
  if (best) return { product: best.product };
  return { product: null, suggestions: scored.slice(0, 3).map((row) => row.product) };
}

/**
 * Bewertet Zutaten der Reihe nach. Was eine Zeile verbraucht, steht der
 * nächsten nicht mehr zur Verfügung.
 *
 * state: always | have | short | missing | unsure | amount_unknown
 */
export function assessIngredients(entries, products, links = new Map()) {
  const pool = new Map(products.map((product) => [product.id, product.total_quantity]));

  return entries.map((entry) => {
    const row = {
      id: entry.id ?? entry.key,
      key: entry.key,
      food_id: entry.food_id,
      unit_id: entry.unit_id,
      name: entry.name,
      note: entry.note,
      quantity: entry.quantity,
      unit: entry.unit_label,
      recipes: entry.recipes ?? [],
      product: null,
      suggestions: [],
      needed: null,
      missing: null,
      approx: false,
      state: 'missing',
    };

    if (entry.always || STAPLES.includes(norm(entry.name))) return { ...row, state: 'always' };

    const found = findProduct(entry, products, links);
    if (found.always) return { ...row, state: 'always' };
    if (!found.product) {
      const suggestions = (found.suggestions ?? []).map(brief);
      return { ...row, suggestions, state: suggestions.length > 0 ? 'unsure' : 'missing' };
    }

    const { product } = found;
    row.product = brief(product);
    const available = pool.get(product.id) ?? 0;
    const need = toProductUnit(entry.quantity, entry.unit, product, entry.name);
    row.needed = need.quantity;
    row.approx = need.approx;

    if (available <= 0) return { ...row, missing: need.quantity };
    if (need.quantity === null) {
      return { ...row, state: SPOONS.has(norm(entry.unit)) ? 'have' : 'amount_unknown' };
    }

    pool.set(product.id, round3(Math.max(0, available - need.quantity)));
    // Zwei Prozent Spielraum: 500 g aus einer 495-g-Packung gelten als genug.
    if (available * 1.02 >= need.quantity) return { ...row, state: 'have' };
    return { ...row, state: 'short', missing: round3(need.quantity - available) };
  });
}

function brief(product) {
  return {
    id: product.id,
    name: product.name,
    unit: product.unit,
    image_url: product.image_url ?? null,
    category_name: product.category_name ?? null,
    total_quantity: product.total_quantity,
    next_best_before: product.next_best_before ?? null,
    content_amount: product.content_amount ?? null,
    content_unit: product.content_unit ?? null,
  };
}

/** Kurzfassung für die Liste "Was kann ich kochen?". */
export function summarizeRecipe(rows, expiringIds = new Set()) {
  const counted = rows.filter((row) => row.state !== 'always');
  const ready = counted.filter((row) => row.state === 'have' || row.state === 'amount_unknown');
  const uses = [...new Set(ready.filter((row) => expiringIds.has(row.product.id)).map((row) => row.product.name))];
  const share = counted.length === 0 ? 0 : ready.length / counted.length;

  return {
    total: counted.length,
    ready: ready.length,
    missing: counted.filter((row) => !ready.includes(row)).map((row) => row.name),
    uses_expiring: uses,
    // Bald Ablaufendes zieht ein Rezept nach vorn, aber nur wenn genug da ist.
    score: round3(share + Math.min(uses.length, 3) * 0.2 * share),
  };
}

/* Sprache ------------------------------------------------------------------ */

/** Sucht den Artikel zu einem gesprochenen Namen. */
export function findSpoken(name, products) {
  const spoken = String(name ?? '').replace(/^(die|der|das|den|unsere?|mein|meine|eine?|noch)\s+/i, '');
  const scored = products
    .map((product) => ({ product, level: matchLevel(spoken, product.name) }))
    .filter((row) => row.level > 0);
  const top = Math.max(0, ...scored.map((row) => row.level));
  let best = scored.filter((row) => (top >= 2 ? row.level >= 2 : true)).map((row) => row.product);
  // Gemeint ist im Zweifel, was da ist.
  const inStock = best.filter((product) => product.total_quantity > 0);
  if (inStock.length > 0) best = inStock;
  return best.length === 1 ? { product: best[0], options: [] } : { product: null, options: best };
}
