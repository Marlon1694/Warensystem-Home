import type { ReactElement, ReactNode, SVGProps } from 'react';
import type { LocationKind } from '../types';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

/**
 * Zweitonige Symbole: weiche Linie, dazu eine Fläche im selben Farbton. Die
 * Fläche folgt currentColor und stimmt damit hell, dunkel und auf Knöpfen.
 */
function Icon({ size = 22, tone, children, ...props }: IconProps & { tone?: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {tone ? <g className="icon__tone" fill="currentColor" stroke="none">{tone}</g> : null}
      {children}
    </svg>
  );
}

export const IconHome = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M4 11.2a2 2 0 0 1 .75-1.55l6-4.85a2 2 0 0 1 2.5 0l6 4.85A2 2 0 0 1 20 11.2V18a2.4 2.4 0 0 1-2.4 2.4H6.4A2.4 2.4 0 0 1 4 18Z" /></>}><path d="M4 11.2a2 2 0 0 1 .75-1.55l6-4.85a2 2 0 0 1 2.5 0l6 4.85A2 2 0 0 1 20 11.2V18a2.4 2.4 0 0 1-2.4 2.4H6.4A2.4 2.4 0 0 1 4 18Z" /><path d="M12 17.2v-3.4c0-2 1.3-3.2 3.6-3.3 0 2.2-1.3 3.4-3.6 3.4-1.7 0-2.8-.9-2.9-2.6 1.7 0 2.7.8 2.9 2.2" /></Icon>
);

export const IconStock = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M5.6 13.2h12.8v5a2.6 2.6 0 0 1-2.6 2.6H8.2a2.6 2.6 0 0 1-2.6-2.6Z" /></>}><path d="M5.6 10.6c0-1.6 1.3-2.8 2.4-3.6h8c1.1.8 2.4 2 2.4 3.6v7.6a2.6 2.6 0 0 1-2.6 2.6H8.2a2.6 2.6 0 0 1-2.6-2.6Z" /><rect x="7" y="3.2" width="10" height="3.8" rx="1.3" /><path d="M9.2 13.2h5.6" /></Icon>
);

export const IconScan = (p: IconProps) => (
  <Icon {...p} tone={<><rect x="5.6" y="6.6" width="12.8" height="10.8" rx="2" /></>}><path d="M3.4 8V6.4a3 3 0 0 1 3-3H8M16 3.4h1.6a3 3 0 0 1 3 3V8M20.6 16v1.6a3 3 0 0 1-3 3H16M8 20.6H6.4a3 3 0 0 1-3-3V16" /><path d="M7.6 8.6v6.8M10.6 8.6v6.8M13.4 8.6v6.8M16.4 8.6v6.8" /></Icon>
);

export const IconCart = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M4.2 10h15.6l-1.4 8.1a2.6 2.6 0 0 1-2.6 2.2H8.2a2.6 2.6 0 0 1-2.6-2.2Z" /></>}><path d="M3 10h18" /><path d="M4.2 10h15.6l-1.4 8.1a2.6 2.6 0 0 1-2.6 2.2H8.2a2.6 2.6 0 0 1-2.6-2.2Z" /><path d="M7.6 9.8 10.4 4M16.4 9.8 13.6 4" /><path d="M9.6 13.6v3M14.4 13.6v3" /></Icon>
);

export const IconChart = (p: IconProps) => (
  <Icon {...p} tone={<><rect x="3.8" y="11.4" width="4.2" height="9" rx="1.6" /><rect x="9.9" y="3.8" width="4.2" height="16.6" rx="1.6" /><rect x="16" y="8.4" width="4.2" height="12" rx="1.6" /></>}><rect x="3.8" y="11.4" width="4.2" height="9" rx="1.6" /><rect x="9.9" y="3.8" width="4.2" height="16.6" rx="1.6" /><rect x="16" y="8.4" width="4.2" height="12" rx="1.6" /></Icon>
);

export const IconSettings = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M10.2 5.3L10.4 2.9L13.6 2.9L13.8 5.3L15.4 6.0L17.3 4.5L19.5 6.7L18.0 8.6L18.7 10.2L21.1 10.4L21.1 13.6L18.7 13.8L18.0 15.4L19.5 17.3L17.3 19.5L15.4 18.0L13.8 18.7L13.6 21.1L10.4 21.1L10.2 18.7L8.6 18.0L6.7 19.5L4.5 17.3L6.0 15.4L5.3 13.8L2.9 13.6L2.9 10.4L5.3 10.2L6.0 8.6L4.5 6.7L6.7 4.5L8.6 6.0Z" /></>}><path d="M10.2 5.3L10.4 2.9L13.6 2.9L13.8 5.3L15.4 6.0L17.3 4.5L19.5 6.7L18.0 8.6L18.7 10.2L21.1 10.4L21.1 13.6L18.7 13.8L18.0 15.4L19.5 17.3L17.3 19.5L15.4 18.0L13.8 18.7L13.6 21.1L10.4 21.1L10.2 18.7L8.6 18.0L6.7 19.5L4.5 17.3L6.0 15.4L5.3 13.8L2.9 13.6L2.9 10.4L5.3 10.2L6.0 8.6L4.5 6.7L6.7 4.5L8.6 6.0Z" /><circle cx="12" cy="12" r="2.9" /></Icon>
);

export const IconPot = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M5 10.6h14v5.8a3.6 3.6 0 0 1-3.6 3.6H8.6A3.6 3.6 0 0 1 5 16.4Z" /></>}><path d="M5 10.6h14v5.8a3.6 3.6 0 0 1-3.6 3.6H8.6A3.6 3.6 0 0 1 5 16.4Z" /><path d="M3 10.6h18M5 13.4H3.6M19 13.4h1.4" /><path d="M9 7.4c-.9-1 .9-1.9 0-3.2M12.2 7.4c-.9-1 .9-1.9 0-3.2M15.4 7.4c-.9-1 .9-1.9 0-3.2" /></Icon>
);

export const IconCalendar = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M3.8 10V8a3 3 0 0 1 3-3h10.4a3 3 0 0 1 3 3v2Z" /></>}><rect x="3.8" y="5" width="16.4" height="15.4" rx="3" /><path d="M3.8 10h16.4M8.2 3.2v3.4M15.8 3.2v3.4M8.2 14h.01M12 14h.01M15.8 14h.01M8.2 17.2h.01M12 17.2h.01" /></Icon>
);

export const IconPutAway = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M4 12.4h16v5.4a2.6 2.6 0 0 1-2.6 2.6H6.6A2.6 2.6 0 0 1 4 17.8Z" /></>}><path d="M12 3.4v7.2M8.8 7.6l3.2 3.2 3.2-3.2" /><path d="M4 12.4h16v5.4a2.6 2.6 0 0 1-2.6 2.6H6.6A2.6 2.6 0 0 1 4 17.8Z" /><path d="M4 12.4 5.8 9M20 12.4 18.2 9M9.8 16.2h4.4" /></Icon>
);

export const IconTag = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M4 6.4A2.4 2.4 0 0 1 6.4 4h5.2a2.4 2.4 0 0 1 1.7.7l6 6a2.4 2.4 0 0 1 0 3.4l-5.2 5.2a2.4 2.4 0 0 1-3.4 0l-6-6a2.4 2.4 0 0 1-.7-1.7Z" /></>}><path d="M4 6.4A2.4 2.4 0 0 1 6.4 4h5.2a2.4 2.4 0 0 1 1.7.7l6 6a2.4 2.4 0 0 1 0 3.4l-5.2 5.2a2.4 2.4 0 0 1-3.4 0l-6-6a2.4 2.4 0 0 1-.7-1.7Z" /><circle cx="8.4" cy="8.4" r="1.3" /></Icon>
);

export const IconUndo = (p: IconProps) => (
  <Icon {...p}><path d="M8.6 5 4.4 9.2l4.2 4.2" /><path d="M4.6 9.2h9.2a5.4 5.4 0 0 1 0 10.8H9.6" /></Icon>
);

export const IconPrint = (p: IconProps) => (
  <Icon {...p} tone={<><rect x="3.6" y="9" width="16.8" height="8.4" rx="2.4" /></>}><rect x="3.6" y="9" width="16.8" height="8.4" rx="2.4" /><path d="M7 9V4.8A1.2 1.2 0 0 1 8.2 3.6h7.6A1.2 1.2 0 0 1 17 4.8V9" /><rect x="7" y="14.4" width="10" height="6" rx="1.2" /></Icon>
);

export const IconLeaf = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M5 14.6C4.4 8.4 9 4.4 19.4 4.6 19.8 14.4 15.8 19.4 9.8 19 7 18.8 5.2 17.2 5 14.6Z" /></>}><path d="M5 14.6C4.4 8.4 9 4.4 19.4 4.6 19.8 14.4 15.8 19.4 9.8 19 7 18.8 5.2 17.2 5 14.6Z" /><path d="M4 20.4c2-4.6 5-7.6 9.4-9.6" /></Icon>
);

export const IconOpen = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M6 9.4h12V18a2.6 2.6 0 0 1-2.6 2.6H8.6A2.6 2.6 0 0 1 6 18Z" /></>}><path d="M6 9.4h12V18a2.6 2.6 0 0 1-2.6 2.6H8.6A2.6 2.6 0 0 1 6 18Z" /><path d="M6 9.4 8.4 6.6M18 9.4l2.4-4.2-6.6-1.6M6 9.4l-1-1.8" /><path d="M9.4 14h5.2" /></Icon>
);

export const IconPlug = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M7 9h10v2.6a5 5 0 0 1-10 0Z" /></>}><path d="M7 9h10v2.6a5 5 0 0 1-10 0Z" /><path d="M9.4 9V4M14.6 9V4M12 16.6v4" /></Icon>
);

export const IconSpark = (p: IconProps) => (
  <Icon {...p} tone={<path d="M10.5 5.5c.6 4 2 5.4 6 6-4 .6-5.4 2-6 6-.6-4-2-5.4-6-6 4-.6 5.4-2 6-6Z" />}><path d="M10.5 5.5c.6 4 2 5.4 6 6-4 .6-5.4 2-6 6-.6-4-2-5.4-6-6 4-.6 5.4-2 6-6ZM18 3.4v3.8M16.1 5.3h3.8M18.4 17v3.2M16.8 18.6H20" /></Icon>
);

export const IconPlus = (p: IconProps) => (
  <Icon {...p}><path d="M12 5.2v13.6M5.2 12h13.6" /></Icon>
);

export const IconMinus = (p: IconProps) => (
  <Icon {...p}><path d="M5.2 12h13.6" /></Icon>
);

export const IconClose = (p: IconProps) => (
  <Icon {...p}><path d="M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6" /></Icon>
);

export const IconCheck = (p: IconProps) => (
  <Icon {...p}><path d="m5 12.6 4.6 4.6L19 7.4" /></Icon>
);

export const IconChevron = (p: IconProps) => (
  <Icon {...p}><path d="m9.4 5.6 6.2 6.4-6.2 6.4" /></Icon>
);

export const IconBack = (p: IconProps) => (
  <Icon {...p}><path d="m14.6 5.6-6.2 6.4 6.2 6.4" /></Icon>
);

export const IconSearch = (p: IconProps) => (
  <Icon {...p} tone={<><circle cx="10.8" cy="10.8" r="6.4" /></>}><circle cx="10.8" cy="10.8" r="6.4" /><path d="m19.8 19.8-4.4-4.4" /></Icon>
);

export const IconTrash = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M6 7.4h12l-.8 10.8a2.4 2.4 0 0 1-2.4 2.2H9.2a2.4 2.4 0 0 1-2.4-2.2Z" /></>}><path d="M6 7.4h12l-.8 10.8a2.4 2.4 0 0 1-2.4 2.2H9.2a2.4 2.4 0 0 1-2.4-2.2Z" /><path d="M4 7.4h16M9 7.2V5.4a1.8 1.8 0 0 1 1.8-1.8h2.4A1.8 1.8 0 0 1 15 5.4v1.8M10.2 11.4v5M13.8 11.4v5" /></Icon>
);

export const IconEdit = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M4.4 19.6 5 15.8 15.6 5.2a2.2 2.2 0 0 1 3.2 3.2L8.2 19Z" /></>}><path d="M4.4 19.6 5 15.8 15.6 5.2a2.2 2.2 0 0 1 3.2 3.2L8.2 19Z" /><path d="m13.6 7.2 3.2 3.2" /></Icon>
);

export const IconAlert = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M10 5.2a2.3 2.3 0 0 1 4 0l6.6 11.6a2.3 2.3 0 0 1-2 3.4H5.4a2.3 2.3 0 0 1-2-3.4Z" /></>}><path d="M10 5.2a2.3 2.3 0 0 1 4 0l6.6 11.6a2.3 2.3 0 0 1-2 3.4H5.4a2.3 2.3 0 0 1-2-3.4Z" /><path d="M12 9.6v4M12 16.6h.01" /></Icon>
);

export const IconClock = (p: IconProps) => (
  <Icon {...p} tone={<><circle cx="12" cy="12" r="8.4" /></>}><circle cx="12" cy="12" r="8.4" /><path d="M12 7.4V12l3 1.9" /></Icon>
);

export const IconSort = (p: IconProps) => (
  <Icon {...p}><path d="M7.6 19.4V5M4.2 8.2 7.6 4.8 11 8.2M16.4 4.6V19M13 15.8l3.4 3.4 3.4-3.4" /></Icon>
);

export const IconMove = (p: IconProps) => (
  <Icon {...p}><path d="M4.2 8.4h13M13.8 4.8l3.6 3.6-3.6 3.6M19.8 15.6h-13M10.2 12l-3.6 3.6 3.6 3.6" /></Icon>
);

export const IconCamera = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M3.6 9.6A2.6 2.6 0 0 1 6.2 7h1l1.1-1.7a2 2 0 0 1 1.7-.9h4a2 2 0 0 1 1.7.9L16.8 7h1a2.6 2.6 0 0 1 2.6 2.6V17a2.6 2.6 0 0 1-2.6 2.6H6.2A2.6 2.6 0 0 1 3.6 17Z" /></>}><path d="M3.6 9.6A2.6 2.6 0 0 1 6.2 7h1l1.1-1.7a2 2 0 0 1 1.7-.9h4a2 2 0 0 1 1.7.9L16.8 7h1a2.6 2.6 0 0 1 2.6 2.6V17a2.6 2.6 0 0 1-2.6 2.6H6.2A2.6 2.6 0 0 1 3.6 17Z" /><circle cx="12" cy="13" r="3.3" /></Icon>
);

export const IconRefresh = (p: IconProps) => (
  <Icon {...p}><path d="M19.8 12a7.8 7.8 0 1 1-2.3-5.5l2.3 2.3M19.8 4.2v4.6h-4.6" /></Icon>
);

export const IconDownload = (p: IconProps) => (
  <Icon {...p}><path d="M12 3.8v10.8M7.8 10.6 12 14.8l4.2-4.2M4.6 17v.8a2.4 2.4 0 0 0 2.4 2.4h10a2.4 2.4 0 0 0 2.4-2.4V17" /></Icon>
);

export const IconUpload = (p: IconProps) => (
  <Icon {...p}><path d="M12 14.8V4M7.8 8.2 12 4l4.2 4.2M4.6 17v.8a2.4 2.4 0 0 0 2.4 2.4h10a2.4 2.4 0 0 0 2.4-2.4V17" /></Icon>
);

export const IconSun = (p: IconProps) => (
  <Icon {...p} tone={<><circle cx="12" cy="12" r="4" /></>}><circle cx="12" cy="12" r="4" /><path d="M12 2.8v1.8M12 19.4v1.8M2.8 12h1.8M19.4 12h1.8M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M18.5 5.5l-1.3 1.3M6.8 17.2l-1.3 1.3" /></Icon>
);

export const IconMoon = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M20 14.2A8.4 8.4 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2Z" /></>}><path d="M20 14.2A8.4 8.4 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2Z" /></Icon>
);

/* Lagerorte ---------------------------------------------------------------- */

const IconFridge = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M5.6 9.8h12.8v8.4a3 3 0 0 1-3 3H8.6a3 3 0 0 1-3-3Z" /></>}><rect x="5.6" y="2.8" width="12.8" height="18.4" rx="3" /><path d="M5.6 9.8h12.8M8.8 6v1.6M8.8 12.8v2.6" /></Icon>
);

const IconFreezer = (p: IconProps) => (
  <Icon {...p}><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.4 4.6 12 7.2l2.6-2.6M9.4 19.4 12 16.8l2.6 2.6" /></Icon>
);

const IconPantry = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M3.8 12h16.4v5.6a2.6 2.6 0 0 1-2.6 2.6H6.4a2.6 2.6 0 0 1-2.6-2.6Z" /></>}><rect x="3.8" y="3.8" width="16.4" height="16.4" rx="2.6" /><path d="M3.8 12h16.4M8 12V8.6h3V12M14 20v-4h3v4" /></Icon>
);

const IconCellar = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M7.7 13h8.6v4H7.7Z" /></>}><path d="M10 3.4h4v4.2l1.8 2.6a3 3 0 0 1 .5 1.7v6.5a2.2 2.2 0 0 1-2.2 2.2H9.9a2.2 2.2 0 0 1-2.2-2.2v-6.5a3 3 0 0 1 .5-1.7L10 7.6Z" /><path d="M7.7 13h8.6M7.7 17h8.6" /></Icon>
);

const IconKitchen = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M17.4 3.4c-1.8 1.2-2.6 3.2-2.6 5.8 0 1.8.9 2.8 2.6 3Z" /></>}><path d="M7 3.4v5.8a2.6 2.6 0 0 0 5.2 0V3.4M9.6 3.4v17.2M17.4 3.4c-1.8 1.2-2.6 3.2-2.6 5.8 0 1.8.9 2.8 2.6 3v8.4" /></Icon>
);

const IconBox = (p: IconProps) => (
  <Icon {...p} tone={<><path d="M4 7.8 12 12v8.4l-8-4.2Z" /></>}><path d="M4 7.8 12 3.6l8 4.2v8.4l-8 4.2-8-4.2Z M4 7.8l8 4.2 8-4.2M12 12v8.4" /></Icon>
);

const LOCATION_ICONS: Record<LocationKind, (p: IconProps) => ReactElement> = {
  fridge: IconFridge,
  freezer: IconFreezer,
  pantry: IconPantry,
  cellar: IconCellar,
  kitchen: IconKitchen,
  other: IconBox,
};

export function LocationIcon({ kind, ...props }: IconProps & { kind: LocationKind }) {
  const Component = LOCATION_ICONS[kind] ?? IconBox;
  return <Component {...props} />;
}
