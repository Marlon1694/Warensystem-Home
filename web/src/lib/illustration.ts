/**
 * Ordnet einem Artikel eine Illustration zu. Grundlage ist der Name, danach
 * die Warengruppe. Wer mit der Wahl nicht einverstanden ist, legt das Bild am
 * Artikel selbst fest – gespeichert als "bild:<Schlüssel>" in image_url.
 */

export const FOOD_LABELS = {
  apfel: 'Obst',
  tomate: 'Tomate',
  karotten: 'Karotten',
  kartoffeln: 'Kartoffeln',
  zwiebeln: 'Zwiebeln',
  spinat: 'Blattgemüse',
  erbsen: 'Erbsen',
  milch: 'Milch',
  joghurt: 'Joghurt',
  butter: 'Butter',
  kaese: 'Käse',
  eier: 'Eier',
  brot: 'Brot',
  toast: 'Toast',
  hackfleisch: 'Hackfleisch',
  haehnchen: 'Geflügel',
  nudeln: 'Nudeln',
  reis: 'Reis',
  mehl: 'Mehl, Zucker',
  haferflocken: 'Müsli',
  konserve: 'Konserve',
  kirschen: 'Einmachglas',
  olivenoel: 'Öl, Essig',
  schokolade: 'Süßes',
  wasser: 'Wasser',
  apfelsaft: 'Saft',
  orangensaft: 'Orangensaft',
  getraenkekiste: 'Getränke',
} as const;

export type FoodKey = keyof typeof FOOD_LABELS;

export const FOOD_KEYS = Object.keys(FOOD_LABELS) as FoodKey[];

const PREFIX = 'bild:';

/**
 * Die Reihenfolge entscheidet: Zusammengesetztes und Zubereitetes steht vor
 * der Zutat, sonst bekäme "Apfelsaft" einen Apfel und "Buttermilch" Butter.
 */
const RULES: Array<[RegExp, FoodKey]> = [
  [/schoko|keks|gummib|praline|bonbon|riegel|chips|kuchen|nutella|eiscreme|speiseeis/, 'schokolade'],
  [/orangensaft|multivitamin/, 'orangensaft'],
  [/saft|schorle|nektar/, 'apfelsaft'],
  [/mineralwasser|sprudel|tafelwasser|^wasser|stilles wasser/, 'wasser'],
  [/\bbier|pils\b|weizenbier|\bwein\b|rotwein|weißwein|\bsekt|limo|\bcola|eistee/, 'getraenkekiste'],
  [/marmelade|konfitüre|eingekocht|eingemacht|gelee|honig|gewürzgurke|gurken im glas|kompott/, 'kirschen'],
  [/joghurt|jogurt|quark|skyr|schmand|sauerrahm|crème|creme fra|frischkäse|pudding/, 'joghurt'],
  [/milchreis/, 'reis'],
  [/milch|sahne|kefir|haferdrink|sojadrink|mandeldrink/, 'milch'],
  [/kichererbse|bohne|passiert|gehackte tomate|tomatenmark|dose|konserve|linsen|mais|thunfisch|suppe|eintopf|ravioli/, 'konserve'],
  [/nudel|spaghetti|penne|pasta|fusilli|makkaroni|tagliatelle|lasagne|spätzle/, 'nudeln'],
  [/käse|gouda|emmentaler|mozzarella|parmesan|feta|camembert|edamer/, 'kaese'],
  [/kartoffel|pommes/, 'kartoffeln'],
  [/haferflocken|müsli|cornflakes|granola/, 'haferflocken'],
  [/toast|zwieback/, 'toast'],
  [/brot|brötchen|baguette|semmel|croissant/, 'brot'],
  [/hähnchen|huhn|hühner|pute|geflügel|chicken/, 'haehnchen'],
  [/hack|fleisch|wurst|salami|schinken|speck|steak|schnitzel|gulasch/, 'hackfleisch'],
  [/mehl|zucker|grieß|backpulver|stärke/, 'mehl'],
  [/\bei(er)?\b|hühnerei/, 'eier'],
  [/butter|margarine/, 'butter'],
  [/öl\b|essig/, 'olivenoel'],
  [/reis\b|couscous|bulgur|quinoa/, 'reis'],
  [/tomate|paprika|ketchup/, 'tomate'],
  [/karotte|möhre|suppengrün/, 'karotten'],
  [/zwiebel|knoblauch|schalotte|lauch/, 'zwiebeln'],
  [/erbse/, 'erbsen'],
  [/spinat|salat|rucola|mangold|kohl|brokkoli|basilikum|petersilie|kräuter|gurke|zucchini/, 'spinat'],
  [/apfel|äpfel|birne|obst|banane|traube|beere/, 'apfel'],
  [/kirsche/, 'kirschen'],
];

const CATEGORY_RULES: Array<[RegExp, FoodKey]> = [
  [/obst|gemüse/, 'apfel'],
  [/molkerei|milch/, 'milch'],
  [/brot|back/, 'brot'],
  [/konserve|vorr/, 'konserve'],
  [/getränk/, 'getraenkekiste'],
  [/süß|snack/, 'schokolade'],
];

function isFoodKey(value: string): value is FoodKey {
  return value in FOOD_LABELS;
}

/** Von Hand gewähltes Bild, sofern eines hinterlegt ist. */
export function chosenIllustration(imageUrl: string | null | undefined): FoodKey | null {
  if (!imageUrl?.startsWith(PREFIX)) return null;
  const key = imageUrl.slice(PREFIX.length);
  return isFoodKey(key) ? key : null;
}

export function illustrationValue(key: FoodKey): string {
  return `${PREFIX}${key}`;
}

export function illustrationFor(
  name: string,
  category?: string | null,
  imageUrl?: string | null,
): FoodKey | null {
  const chosen = chosenIllustration(imageUrl);
  if (chosen) return chosen;

  const byName = RULES.find(([pattern]) => pattern.test(name.toLowerCase()));
  if (byName) return byName[1];

  const group = category?.toLowerCase() ?? '';
  return CATEGORY_RULES.find(([pattern]) => pattern.test(group))?.[1] ?? null;
}
