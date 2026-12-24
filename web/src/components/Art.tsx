import { IconStock, LocationIcon } from './Icons';
import { illustrationFor, type FoodKey } from '../lib/illustration';
import type { LocationKind } from '../types';

const files = import.meta.glob<string>('../assets/food/*.webp', { eager: true, import: 'default' });

function fileOf(name: string): string | undefined {
  return files[`../assets/food/${name}.webp`];
}

type Size = 'sm' | 'md' | 'lg';

/** Illustration neben einem Namen – rein schmückend, der Name steht im Text. */
function Picture({ file, size }: { file: string; size: Size }) {
  return <img className={`art art--${size}`} src={fileOf(file)} alt="" loading="lazy" decoding="async" />;
}

export function FoodPicture({ food, size = 'md' }: { food: FoodKey; size?: Size }) {
  return <Picture file={food} size={size} />;
}

/** Bild zu einem Artikel; ohne Treffer ein neutrales Feld mit Symbol. */
export function ProductArt({
  name,
  category,
  imageUrl,
  size = 'md',
}: {
  name: string;
  category?: string | null;
  imageUrl?: string | null;
  size?: Size;
}) {
  const food = illustrationFor(name, category, imageUrl);
  if (food) return <Picture file={food} size={size} />;

  return (
    <span className={`art art--${size} art--blank`} aria-hidden="true">
      <IconStock size={size === 'lg' ? 40 : 20} />
    </span>
  );
}

const LOCATION_FILES: Partial<Record<LocationKind, string>> = {
  fridge: 'kuehlschrank',
  freezer: 'gefriertruhe',
  pantry: 'vorratsregal',
  kitchen: 'herd',
  cellar: 'getraenkekiste',
};

export function LocationArt({ kind, size = 'md' }: { kind: LocationKind; size?: Size }) {
  const file = LOCATION_FILES[kind];
  if (file) return <Picture file={file} size={size} />;

  return (
    <span className={`art art--${size} art--blank`} aria-hidden="true">
      <LocationIcon kind={kind} size={20} />
    </span>
  );
}

export function GroceryBag({ className }: { className?: string }) {
  return <img className={className} src={fileOf('einkaufstuete')} alt="" decoding="async" />;
}

/** Hausform mit Blatt – dasselbe Zeichen wie auf dem Home-Bildschirm. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M14.1 2.7a3 3 0 0 1 3.8 0l10 8.2A3 3 0 0 1 29 13.2V26a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V13.2a3 3 0 0 1 1.1-2.3Z" fill="var(--logo)" />
      <path d="M15.2 25v-5.2C10.6 19.6 8.5 17 8.3 12.8c4 .1 6.5 1.6 7.5 4.5 1-3.6 3.7-5.5 8-5.6-.1 5-2.6 7.9-7 8.2V25Z" fill="var(--logo-leaf)" />
    </svg>
  );
}
