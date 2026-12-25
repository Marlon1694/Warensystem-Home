export type LocationKind = 'fridge' | 'freezer' | 'pantry' | 'cellar' | 'kitchen' | 'other';

export type MovementType = 'purchase' | 'consume' | 'waste' | 'move' | 'correction';

export interface StorageLocation {
  id: number;
  name: string;
  kind: LocationKind;
  note: string | null;
  sort_order: number;
  article_count: number;
  batch_count: number;
}

export interface Category {
  id: number;
  name: string;
  color: string;
  sort_order: number;
  article_count: number;
}

export interface Product {
  id: number;
  name: string;
  brand: string | null;
  barcode: string | null;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  default_location_id: number | null;
  default_location_name: string | null;
  unit: string;
  min_stock: number;
  package_size: number | null;
  default_shelf_life_days: number | null;
  after_opening_days: number | null;
  content_amount: number | null;
  content_unit: string | null;
  image_url: string | null;
  note: string | null;
  archived: boolean;
  total_quantity: number;
  batch_count: number;
  next_best_before: string | null;
  /** 1, wenn dieses Datum nur geschätzt ist. */
  next_estimated?: number;
  below_min_stock: boolean;
}

export interface StockBatch {
  id: number;
  product_id: number;
  location_id: number;
  location_name: string;
  location_kind: LocationKind;
  quantity: number;
  unit: string;
  best_before: string | null;
  best_before_estimated?: number;
  opened: boolean;
  price: number | null;
  note: string | null;
  created_at: string;
  product_name?: string;
  brand?: string | null;
  image_url?: string | null;
  category_name?: string | null;
}

export interface Movement {
  id: number;
  product_id: number;
  type: MovementType;
  quantity: number;
  unit: string;
  price: number | null;
  note: string | null;
  created_at: string;
  location_name: string | null;
  to_location_name: string | null;
}

export interface ProductDetail extends Product {
  batches: StockBatch[];
  movements: Movement[];
}

export interface ExpiringBatch {
  id: number;
  product_id: number;
  location_id: number;
  product_name: string;
  brand: string | null;
  image_url: string | null;
  quantity: number;
  unit: string;
  best_before: string;
  best_before_estimated?: number;
  opened: boolean;
  location_name: string;
  location_kind: LocationKind;
  category_name: string | null;
  category_color: string | null;
  days_left: number;
}

export interface ShoppingItem {
  id: number;
  product_id: number | null;
  product_name: string | null;
  brand: string | null;
  image_url: string | null;
  name: string;
  quantity: number;
  unit: string;
  note: string | null;
  done: boolean;
  source: 'manual' | 'auto';
  min_stock: number | null;
  current_quantity: number;
  category_name: string | null;
  category_color: string | null;
}

export interface Overview {
  products_total: number;
  products_in_stock: number;
  batches: number;
  stock_value: number;
  expired: number;
  expiring_soon: number;
  below_min_stock: number;
  shopping_open: number;
  warn_days: number;
  by_location: Array<{
    id: number;
    name: string;
    kind: LocationKind;
    products: number;
    batches: number;
    value: number;
  }>;
}

export interface ActivitySeries {
  days: number;
  from: string;
  series: Array<{
    day: string;
    consume: number;
    waste: number;
    purchase: number;
    consume_value: number;
    waste_value: number;
  }>;
}

export interface TopItems {
  days: number;
  type: 'consume' | 'waste';
  items: Array<{
    id: number;
    name: string;
    brand: string | null;
    unit: string;
    category_name: string | null;
    category_color: string | null;
    bookings: number;
    quantity: number;
    value: number;
  }>;
}

export interface WasteReport {
  days: number;
  from: string;
  consume_bookings: number;
  waste_bookings: number;
  consume_value: number;
  waste_value: number;
  waste_ratio: number;
  by_category: Array<{
    category_name: string;
    category_color: string;
    bookings: number;
    value: number;
  }>;
}

export interface BarcodeLookup {
  source: 'local' | 'openfoodfacts' | 'none';
  barcode: string;
  product: Product | null;
  suggestion: {
    name: string;
    brand: string | null;
    package_text: string | null;
    image_url: string | null;
  } | null;
}

export interface Settings {
  household_name: string;
  expiry_warn_days: string;
  currency: string;
  /** Abschaltbare Funktionen als JSON, siehe lib/features.ts. */
  features?: string;
  home_assistant?: string;
  mealie_enabled?: string;
  gemini_enabled?: string;
  mealie_sync?: string;
  /** Zusammenstellung der Übersicht als JSON, siehe lib/dashboard.ts. */
  dashboard_layout?: string;
}

/** Jüngste Buchungen über alle Artikel hinweg. */
export interface RecentMovement {
  id: number;
  product_id: number;
  product_name: string;
  image_url: string | null;
  type: MovementType;
  quantity: number;
  unit: string;
  price: number | null;
  note: string | null;
  created_at: string;
  category_name: string | null;
  category_color: string | null;
  location_name: string | null;
  to_location_name: string | null;
}

export interface Meta {
  units: string[];
  location_kinds: LocationKind[];
  movement_types: MovementType[];
  dashboard_widgets: string[];
  dashboard_tiles: string[];
  default_dashboard: Array<{ id: string; type: string; options: Record<string, unknown> }>;
  revision: number;
}

/** Verweis auf eine Buchung, die sich zurücknehmen lässt. */
export interface Undo {
  token: string;
  label: string;
}

export interface Booked {
  undo?: Undo;
  product?: Product;
  batch?: StockBatch | null;
}

export interface MinStockHint {
  id: number;
  name: string;
  unit: string;
  min_stock: number;
  image_url: string | null;
  category_name: string | null;
  weekly: number;
  suggested: number;
}

/* Mehrere auf einmal -------------------------------------------------------- */

/** Vorschlag aus Foto oder Bestelltext, bevor ihn jemand geprüft hat. */
export interface IntakeItem {
  name: string;
  brand: string | null;
  barcode: string | null;
  product_id: number | null;
  /** Ähnlicher eigener Artikel, bei dem lieber nachgefragt wird. */
  maybe_id?: number | null;
  maybe_quantity?: number;
  sure: boolean;
  quantity: number;
  unit: string;
  content_amount: number | null;
  content_unit: 'g' | 'ml' | 'Stk' | null;
  best_before: string | null;
  price: number | null;
  category: string | null;
  storage: 'fridge' | 'freezer' | 'pantry' | null;
  /** Blieb zuletzt draußen. */
  skip?: boolean;
  /** Wortlaut auf Bon oder Bestellung, damit eine Zuordnung gemerkt wird. */
  source?: string;
  /** Haltbarkeit in Tagen laut Gemini. */
  days?: ShelfDays;
}

export interface ShelfDays { fridge: number | null; freezer: number | null; pantry: number | null }

export type IntakeBooking = Omit<IntakeItem, 'sure' | 'maybe_id' | 'maybe_quantity' | 'category' | 'storage' | 'days' | 'skip'> & {
  best_before_estimated: boolean;
  category_id: number | null;
  location_id: number | null;
};

export interface GeminiConfig {
  enabled: boolean;
  has_key: boolean;
  model: string;
}

/* Mealie -------------------------------------------------------------------- */

export interface MealieConfig {
  enabled: boolean;
  url: string;
  has_token: boolean;
  list: string;
  sync: boolean;
  connection?: { version: string; household: string | null; recipes: number; lists: string[] };
}

export interface CookableRecipe {
  id: string;
  slug: string;
  name: string;
  image: boolean;
  total_time: string | null;
  total: number;
  ready: number;
  missing: string[];
  uses_expiring: string[];
}

export interface IngredientProduct {
  id: number;
  name: string;
  unit: string;
  image_url: string | null;
  category_name: string | null;
  total_quantity: number;
  next_best_before: string | null;
  content_amount: number | null;
  content_unit: string | null;
}

export interface Ingredient {
  id: string;
  key: string;
  name: string;
  note: string | null;
  quantity: number;
  unit: string;
  recipes: string[];
  product: IngredientProduct | null;
  suggestions: IngredientProduct[];
  needed: number | null;
  missing: number | null;
  approx: boolean;
  state: 'always' | 'have' | 'short' | 'missing' | 'unsure' | 'amount_unknown';
  book?: number;
  on_list?: boolean;
}

export interface RecipeDetail {
  id: string;
  slug: string;
  name: string;
  image: boolean;
  total_time: string | null;
  servings: number | null;
  base_servings: number | null;
  url: string;
  ingredients: Ingredient[];
}

export interface MealPlan {
  start: string;
  end: string;
  target: string;
  meals: Array<{ id: number; date: string; meal: string; name: string; slug: string | null }>;
  ingredients: Ingredient[];
}

export interface MealieShopping {
  active: boolean;
  list: string;
  error: string | null;
  items: Array<{ id: string; name: string; food: string; done: boolean }>;
}
