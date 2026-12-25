/**
 * Übliche Haltbarkeit nach dem Einkauf, in Tagen und bewusst vorsichtig. Das
 * ersetzt kein aufgedrucktes Datum und erst recht kein Verbrauchsdatum; die
 * App kennzeichnet solche Angaben als geschätzt.
 *
 * Ohne Datenbank und Netz, damit Server, Oberfläche und Demo gleich rechnen.
 */

/** [Muster, Kühlschrank, Gefrierfach, ungekühlt, Gruppe] – null: gehört dort nicht hin. */
const FOODS = [
  // Haltbar gemacht, vor den frischen Verwandten.
  [/h-?milch|haltbare?.?milch|(hafer|soja|mandel|kokos)(milch|drink)|kondensmilch/, 60, null, 60, 'milch'],
  [/konserve|dose\b|passata|passierte|tomatenmark|gehackte tomaten|kidney|kichererbsen|mais\b|sauerkraut|gewürzgurken|essiggurken|cornichon|oliven/, 180, null, 540, 'vorrat'],
  [/tiefgekühlt|tiefgefroren|\btk\b|pizza|pommes|fischstäbchen|rahmspinat|eiscreme|speiseeis/, 2, 120, null, 'tk'],
  [/räucherlachs|graved|räucherforelle|matjes/, 7, 60, null, 'fleisch'],
  [/thunfisch|sardinen/, 2, null, 720, 'vorrat'],
  // Roh und empfindlich.
  [/hack(fleisch|\b)|gehacktes|mett\b|tatar|gewolft|burger ?patt/, 1, 90, null, 'fleisch'],
  [/hähnchen|haehnchen|huhn|hühner|pute|truthahn|ente\b|enten|gans\b|geflügel|chicken/, 2, 180, null, 'fleisch'],
  [/bratwurst|rostbratwurst|merguez|salsiccia/, 2, 60, null, 'fleisch'],
  [/salami|schinken(speck|würfel)|speck\b|bacon|serrano|parma|cabanossi|landjäger|pfefferbeißer/, 14, 90, null, 'fleisch'],
  [/wurst|würst|wiener|aufschnitt|lyoner|leberkäse|mortadella|schinken/, 5, 60, null, 'fleisch'],
  [/leber\b|niere|innereien/, 1, 90, null, 'fleisch'],
  [/lachs|forelle|kabeljau|dorsch|seelachs|fisch|garnele|shrimp|muschel|scampi|zander|hering/, 1, 90, null, 'fleisch'],
  [/gulasch|geschnetzelt|ragout|schaschlik/, 2, 150, null, 'fleisch'],
  [/steak|filet|entrec|rumpst|roast ?beef|rib-?eye|rind|kalb|lamm|wild\b|hirsch|reh\b|braten|rouladen|schnitzel|kotelett|schwein|nacken|haxe|spare ?rib|fleisch/, 3, 180, null, 'fleisch'],
  // Haltbare Vorräte, vor Milch und Gemüse ("Erdnussbutter", "Apfelsaft").
  [/nudel|pasta|spaghetti|penne|fusilli|reis\b|couscous|bulgur|linsen|bohnen getrocknet/, null, null, 365, 'vorrat'],
  [/mehl|grieß|haferflocken|müsli|cornflakes|backpulver|hefe trocken|paniermehl|püree/, null, null, 180, 'vorrat'],
  [/zucker\b|salz\b|honig\b|essig\b/, null, null, 720, 'vorrat'],
  [/\böl\b|olivenöl|rapsöl|sonnenblumenöl/, null, null, 270, 'gewürz'],
  [/marmelade|konfitüre|nutella|nussnougat|erdnussbutter|senf|ketchup|mayo|sauce|soße|pesto|gewürz|pfeffer|paprikapulver/, 180, null, 240, 'gewürz'],
  [/kaffee|espresso|\btee\b|kakao/, null, null, 270, 'vorrat'],
  [/schokolade|kekse|gummibär|chips|cracker|nüsse|mandeln|bonbon|riegel|lebkuchen/, null, null, 120, 'süß'],
  [/saft\b|schorle|cola|limo|wasser\b|bier|sekt\b|wein\b|sirup/, 180, null, 180, 'getränk'],
  // Milch und Eier.
  [/joghurt|jogurt|skyr|quark|kefir|buttermilch|pudding|dessert/, 10, null, null, 'milch'],
  [/frischkäse|mozzarella|feta|hirtenkäse|hüttenkäse|ricotta|mascarpone/, 10, null, null, 'milch'],
  [/parmesan|grana|bergkäse|hartkäse|gouda|emmentaler|edamer|cheddar/, 21, 120, null, 'milch'],
  [/käse|kaese|camembert|brie\b/, 12, 90, null, 'milch'],
  [/butter\b|margarine/, 28, 180, null, 'milch'],
  [/sahne|schmand|creme fraiche|crème fraîche|saure/, 10, null, null, 'milch'],
  [/milch/, 6, null, null, 'milch'],
  [/\bei(er)?\b|\beier/, 21, null, 14, 'milch'],
  // Frisch vom Feld und Brot.
  [/toast|knäckebrot/, 10, 90, 7, 'brot'],
  [/brötchen|baguette|croissant|semmel|brezel/, 2, 60, 1, 'brot'],
  [/brot|kuchen/, 5, 90, 4, 'brot'],
  [/salat|rucola|spinat|kräuter|basilikum|petersilie|schnittlauch|sprossen/, 3, null, 1, 'obst'],
  [/erdbeer|himbeer|brombeer|heidelbeer|blaubeer|beeren|kirsche/, 3, 240, 1, 'obst'],
  [/pilze|champignon|spargel/, 4, 180, 1, 'obst'],
  [/brokkoli|blumenkohl|zucchini|gurke|paprika|aubergine|bohnen|lauch|porree|fenchel|radieschen/, 6, 240, 3, 'obst'],
  [/tomate|avocado|banane|mango|pfirsich|nektarine|pflaume|trauben|birne|kiwi|melone|ananas/, 6, 240, 4, 'obst'],
  [/karotte|möhre|kohl|sellerie|rote bete|kürbis|rüben|ingwer/, 18, 240, 7, 'obst'],
  [/apfel|äpfel|zitrone|orange|mandarine|clementine|limette/, 25, null, 12, 'obst'],
  [/kartoffel|zwiebel|knoblauch/, null, null, 25, 'obst'],
];

/** Wenn nur die Warengruppe bekannt ist. Fleisch ohne Näheres zählt als Hack. */
const GROUPS = [
  [/fleisch|fisch/i, 1, 90, null, 'fleisch'],
  [/obst|gemüse/i, 5, 240, 3, 'obst'],
  [/milch|molkerei/i, 7, null, null, 'milch'],
  [/brot|back/i, 4, 60, 3, 'brot'],
  [/tiefkühl/i, 1, 120, null, 'tk'],
  [/konserve|vorr/i, null, null, 270, 'vorrat'],
  [/getränk/i, 120, null, 180, 'getränk'],
  [/süß|snack/i, null, null, 120, 'süß'],
  [/gewürz|sauce/i, 90, null, 240, 'gewürz'],
];

const PLACE = { fridge: 1, freezer: 2 };

/** Tage oder null, wenn es keine vernünftige Schätzung gibt. */
export function usualDays(name, category, kind) {
  return find(name, category)?.[PLACE[kind] ?? 3] ?? null;
}

function find(name, category) {
  const text = ` ${String(name ?? '').toLowerCase()} `;
  return FOODS.find(([pattern]) => pattern.test(text)) ?? GROUPS.find(([pattern]) => pattern.test(category ?? ''));
}

/** Wohin so etwas meist kommt: fridge, freezer, pantry oder null. */
export function usualPlace(name, category) {
  const row = find(name, category);
  if (!row) return null;
  const [, fridge, , pantry, group] = row;
  if (group === 'tk') return 'freezer';
  if (pantry === null) return 'fridge';
  return fridge !== null && fridge > pantry ? 'fridge' : 'pantry';
}

/** Gefriergut und rohes Fleisch: das wandert meist ins Lager, nicht auf den Tisch. */
export function usuallyStored(name, category) {
  const row = find(name, category);
  return Boolean(row) && (row[4] === 'tk' || (row[4] === 'fleisch' && row[1] <= 3));
}

/** Passende Warengruppe unter denen des Haushalts; die Namen darf er ändern. */
export function usualCategory(name, categories) {
  const group = find(name)?.[4];
  const pattern = GROUPS.find((row) => row[4] === group)?.[0];
  return pattern ? categories.find((category) => pattern.test(category.name)) ?? null : null;
}

const FIELD = { fridge: 'fridge', freezer: 'freezer' };

/**
 * Schätzung fürs MHD. Kennt auch die KI einen Wert, gilt der kleinere: zu früh
 * nachsehen schadet nicht, zu spät schon.
 */
export function estimateDays({ name, category, days = null }, kind) {
  const usual = usualDays(name, category, kind);
  const told = Number(days?.[FIELD[kind] ?? 'pantry']) || null;
  if (usual === null) return told;
  return told === null ? usual : Math.min(usual, told);
}

export function estimateDate(item, kind, from = new Date().toISOString().slice(0, 10)) {
  const days = estimateDays(item, kind);
  if (!days) return null;
  const date = new Date(`${from}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
