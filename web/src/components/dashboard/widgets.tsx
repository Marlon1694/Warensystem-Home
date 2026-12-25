import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LocationArt, ProductArt } from '../Art';
import { Sheet } from '../Sheet';
import { EmptyState, ExpiryBadge, ListSkeleton } from '../ui';
import {
  IconAlert,
  IconCart,
  IconChart,
  IconCheck,
  IconChevron,
  IconClock,
  IconStock,
  IconTrash,
} from '../Icons';
import { useToast } from '../Toast';
import { RecipeRow } from '../../pages/CookingPage';
import { useFeatures } from '../../lib/features';
import {
  useBatches,
  useConsume,
  useCookable,
  useExpiring,
  useLocations,
  useOverview,
  useProducts,
  useRecentMovements,
  useShoppingList,
  useUpdateShoppingItem,
} from '../../api/hooks';
import { MOVEMENT_LABELS, formatDateTime, formatMoney, formatQuantity } from '../../lib/format';
import { TILE_CATALOG, type TileKey, type Widget } from '../../lib/dashboard';
import type { ExpiringBatch } from '../../types';

interface WidgetProps {
  widget: Widget;
  currency: string;
  warnDays: number;
}

/** Überschrift plus Inhalt – alle Abschnitte sehen gleich aus. */
function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card panel">
      <div className="section-title">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const TILE_ICONS: Record<TileKey, typeof IconAlert> = {
  expired: IconAlert,
  expiring_soon: IconClock,
  below_min_stock: IconCart,
  products_in_stock: IconStock,
  shopping_open: IconCart,
  batches: IconStock,
  stock_value: IconChart,
};

function limitOf(widget: Widget, fallback = 5): number {
  const value = Number(widget.options.limit);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

/* ------------------------------------------------------------------------ */
/* Kennzahlen                                                                */
/* ------------------------------------------------------------------------ */

function StatsWidget({ widget, currency }: WidgetProps) {
  const overview = useOverview();
  const tiles = (Array.isArray(widget.options.tiles) ? widget.options.tiles : []) as TileKey[];
  const chosen = tiles.filter((tile) => tile in TILE_CATALOG);

  if (chosen.length === 0) {
    return <p className="small muted">Keine Kennzahl ausgewählt – über das Zahnrad eine hinzufügen.</p>;
  }

  return (
    <div className={chosen.length === 4 ? 'tiles tiles--even' : 'tiles'}>
      {chosen.map((key) => {
        const info = TILE_CATALOG[key];
        const Icon = TILE_ICONS[key];
        const raw = overview.data?.[key];
        const value = typeof raw === 'number'
          ? (info.money ? formatMoney(raw, currency) : String(raw))
          : '–';

        const className = [
          'stat',
          info.tone === 'critical' ? 'stat--critical' : '',
          info.tone === 'warning' ? 'stat--warning' : '',
          info.tone === 'brand' ? 'stat--brand' : '',
        ].filter(Boolean).join(' ');

        const body = (
          <>
            <span className={info.money ? 'stat__value stat__value--money numeric' : 'stat__value numeric'}>
              <Icon size={20} /> {value}
            </span>
            <span className="stat__label">{info.label}</span>
          </>
        );

        return info.to
          ? <Link key={key} to={info.to} className={className}>{body}</Link>
          : <div key={key} className={className}>{body}</div>;
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Bald aufbrauchen                                                          */
/* ------------------------------------------------------------------------ */

function ExpiringWidget({ widget, warnDays }: WidgetProps) {
  const days = Number.isInteger(Number(widget.options.days)) ? Number(widget.options.days) : undefined;
  const expiring = useExpiring(days);
  const consume = useConsume();
  const toast = useToast();
  const [asking, setAsking] = useState<ExpiringBatch | null>(null);

  const limit = limitOf(widget, 10);
  const effectiveWarnDays = days ?? warnDays;

  /** Ganzer Posten in einem Schritt – der Regelfall bei ablaufender Ware. */
  async function bookWholeBatch(batch: ExpiringBatch, type: 'consume' | 'waste') {
    setAsking(null);

    try {
      const { undo } = await consume.mutateAsync({
        product_id: batch.product_id,
        stock_item_id: batch.id,
        quantity: batch.quantity,
        type,
      });
      toast.notify(
        `${formatQuantity(batch.quantity, batch.unit)} ${batch.product_name} ` +
        `${type === 'consume' ? 'verbraucht' : 'entsorgt'}`,
        undo,
      );
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Buchung fehlgeschlagen');
    }
  }

  return (
    <Section
      title="Bald aufbrauchen"
      action={<span className="small muted">Vorwarnung {effectiveWarnDays} Tage</span>}
    >
      {expiring.isPending ? <ListSkeleton /> : null}

      {expiring.data?.length === 0 ? (
                  <EmptyState
            icon={<IconCheck size={30} />}
            title="Nichts läuft demnächst ab"
            hint="Alle Mindesthaltbarkeitsdaten liegen außerhalb der Vorwarnzeit."
          />
      ) : null}

      {expiring.data && expiring.data.length > 0 ? (
        <>
          <ul className="list">
            {expiring.data.slice(0, limit).map((batch) => (
              <li key={batch.id}>
                <div className="list__item">
                  <Link to={`/artikel/${batch.product_id}`} className="list__link">
                    <ProductArt name={batch.product_name} category={batch.category_name} imageUrl={batch.image_url} />
                    <span className="list__body">
                      <span className="list__title">{batch.product_name}</span>
                      <span className="list__meta">
                        <span className="truncate">
                          {formatQuantity(batch.quantity, batch.unit)} · {batch.location_name}
                          {batch.opened ? ' · offen' : ''}
                        </span>
                      </span>
                    </span>
                    <ExpiryBadge short bestBefore={batch.best_before} estimated={Boolean(batch.best_before_estimated)} warnDays={effectiveWarnDays} />
                  </Link>

                  <button
                    type="button"
                    className="tick"
                    onClick={() => setAsking(batch)}
                    disabled={consume.isPending}
                  >
                    <IconCheck size={16} />
                    <span className="visually-hidden">{batch.product_name} ausbuchen</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {expiring.data.length > limit ? (
            <Link to="/bestand?filter=bald" className="panel__more">
              Alle {expiring.data.length} anzeigen
            </Link>
          ) : null}
        </>
      ) : null}

      <Sheet
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={asking?.product_name ?? ''}
        description={asking ? `${formatQuantity(asking.quantity, asking.unit)} · ${asking.location_name}` : undefined}
      >
        {asking ? (
          <div className="stack stack--tight">
            <button type="button" className="btn btn--primary btn--block" onClick={() => void bookWholeBatch(asking, 'consume')}>
              <IconCheck size={18} /> Alles verbraucht
            </button>
            <button type="button" className="btn btn--danger btn--block" onClick={() => void bookWholeBatch(asking, 'waste')}>
              <IconTrash size={18} /> Entsorgt
            </button>
            <Link to={`/artikel/${asking.product_id}`} className="btn btn--ghost btn--block">Nur einen Teil buchen</Link>
          </div>
        ) : null}
      </Sheet>
    </Section>
  );
}

/* ------------------------------------------------------------------------ */
/* Lagerorte                                                                 */
/* ------------------------------------------------------------------------ */

function LocationsWidget() {
  const locations = useLocations();

  return (
    <Section title="Lagerorte" action={<Link to="/einstellungen" className="small">Verwalten</Link>}>
      {locations.isPending ? <ListSkeleton rows={3} /> : (
        <ul className="list">
          {locations.data?.map((location) => (
            <li key={location.id}>
              <Link to={`/bestand?ort=${location.id}`} className="list__item">
                <LocationArt kind={location.kind} />
                <div className="list__body">
                  <div className="list__title">{location.name}</div>
                  {location.note ? (
                    <div className="list__meta"><span className="truncate">{location.note}</span></div>
                  ) : null}
                </div>
                <span className="list__value numeric">
                  {location.article_count}
                  <span className="small muted"> Art.</span>
                </span>
                <IconChevron size={16} className="list__chevron" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/* ------------------------------------------------------------------------ */
/* Einkaufsliste                                                             */
/* ------------------------------------------------------------------------ */

function ShoppingWidget({ widget }: WidgetProps) {
  const list = useShoppingList();
  const limit = limitOf(widget);
  const open = list.data?.filter((item) => !item.done) ?? [];
  const updateItem = useUpdateShoppingItem();
  const toast = useToast();

  async function tick(id: number, name: string) {
    try {
      await updateItem.mutateAsync({ id, done: true });
      toast.notify(`${name} liegt im Wagen`);
    } catch (error) {
      toast.warn(error instanceof Error ? error.message : 'Änderung fehlgeschlagen');
    }
  }

  return (
    <Section
      title="Einkaufsliste"
      action={<Link to="/einkauf" className="small">Öffnen</Link>}
    >
      {list.isPending ? <ListSkeleton rows={3} /> : open.length === 0 ? (
                  <EmptyState icon={<IconCart size={28} />} title="Nichts offen" />
      ) : (
        <ul className="list">
          {open.slice(0, limit).map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="list__item list__item--slim"
                onClick={() => void tick(item.id, item.name)}
                disabled={updateItem.isPending}
              >
                <span className="checkbox" aria-hidden="true" />
                <span className="list__body">
                  <span className="list__title">{item.name}</span>
                  <span className="visually-hidden">in den Wagen legen</span>
                </span>
                <span className="list__value list__value--quiet">{formatQuantity(item.quantity, item.unit)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open.length > limit ? (
        <Link to="/einkauf" className="panel__more">
          Alle {open.length} anzeigen
        </Link>
      ) : null}
    </Section>
  );
}

/* ------------------------------------------------------------------------ */
/* Unter Mindestbestand                                                      */
/* ------------------------------------------------------------------------ */

function LowStockWidget({ widget }: WidgetProps) {
  const products = useProducts({});
  const limit = limitOf(widget);
  const low = products.data?.filter((product) => product.below_min_stock) ?? [];

  return (
    <Section title="Unter Mindestbestand">
      {products.isPending ? <ListSkeleton rows={3} /> : low.length === 0 ? (
                  <EmptyState icon={<IconCheck size={28} />} title="Alle Mindestbestände erfüllt" />
      ) : (
        <ul className="list">
          {low.slice(0, limit).map((product) => (
            <li key={product.id}>
              <Link to={`/artikel/${product.id}`} className="list__item">
                <ProductArt name={product.name} category={product.category_name} imageUrl={product.image_url} />
                <div className="list__body">
                  <div className="list__title">{product.name}</div>
                  <div className="list__meta">
                    <span className="truncate">
                      {formatQuantity(product.total_quantity, product.unit)} von {formatQuantity(product.min_stock, product.unit)}
                    </span>
                  </div>
                </div>
                <IconChevron size={16} className="list__chevron" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {low.length > limit ? (
        <Link to="/bestand?filter=mindestbestand" className="panel__more">
          Alle {low.length} anzeigen
        </Link>
      ) : null}
    </Section>
  );
}

/* ------------------------------------------------------------------------ */
/* Letzte Buchungen                                                          */
/* ------------------------------------------------------------------------ */

function RecentWidget({ widget }: WidgetProps) {
  const limit = limitOf(widget);
  const recent = useRecentMovements(limit);

  return (
    <Section title="Letzte Buchungen">
      {recent.isPending ? <ListSkeleton rows={3} /> : recent.data?.length === 0 ? (
                  <EmptyState icon={<IconClock size={28} />} title="Noch nichts gebucht" />
      ) : (
        <ul className="list">
          {recent.data?.map((movement) => (
            <li key={movement.id}>
              <Link to={`/artikel/${movement.product_id}`} className="list__item">
                <ProductArt name={movement.product_name} category={movement.category_name} imageUrl={movement.image_url} />
                <div className="list__body">
                  <div className="list__title">{movement.product_name}</div>
                  <div className="list__meta">
                    <span className="truncate">
                      {MOVEMENT_LABELS[movement.type] ?? movement.type} · {formatDateTime(movement.created_at)}
                    </span>
                  </div>
                </div>
                <span className="list__value">
                  {movement.quantity > 0 ? '+' : ''}
                  {formatQuantity(movement.quantity, movement.unit)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/* ------------------------------------------------------------------------ */
/* Bestand eines Lagerorts                                                   */
/* ------------------------------------------------------------------------ */

function LocationStockWidget({ widget, warnDays }: WidgetProps) {
  const locationId = Number(widget.options.location_id) || null;
  const locations = useLocations();
  const batches = useBatches({ location: locationId });
  const limit = limitOf(widget);

  const location = locations.data?.find((row) => row.id === locationId);

  if (!locationId) {
    return (
      <Section title="Bestand eines Lagerorts">
        <p className="small muted">Kein Lagerort gewählt – über das Zahnrad einen auswählen.</p>
      </Section>
    );
  }

  return (
    <Section
      title={location?.name ?? 'Lagerort'}
      action={<Link to={`/bestand?ort=${locationId}`} className="small">Alle anzeigen</Link>}
    >
      {batches.isPending ? <ListSkeleton rows={3} /> : batches.data?.length === 0 ? (
                  <EmptyState icon={<IconStock size={28} />} title="Hier liegt gerade nichts" />
      ) : (
        <ul className="list">
          {batches.data?.slice(0, limit).map((batch) => (
            <li key={batch.id}>
              <Link to={`/artikel/${batch.product_id}`} className="list__item">
                <ProductArt name={batch.product_name ?? ''} category={batch.category_name} imageUrl={batch.image_url} />
                <div className="list__body">
                  <div className="list__title">{batch.product_name}</div>
                  <div style={{ marginTop: 4 }}>
                    <ExpiryBadge bestBefore={batch.best_before} estimated={Boolean(batch.best_before_estimated)} warnDays={warnDays} />
                  </div>
                </div>
                <span className="list__value">{formatQuantity(batch.quantity, batch.unit)}</span>
                <IconChevron size={16} className="list__chevron" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/* ------------------------------------------------------------------------ */
/* Notiz                                                                     */
/* ------------------------------------------------------------------------ */

function NoteWidget({ widget }: WidgetProps) {
  const title = String(widget.options.title ?? 'Notiz');
  const text = String(widget.options.text ?? '');

  return (
    <Section title={title}>
      <div className="panel__text">
        {text ? (
          <p style={{ whiteSpace: 'pre-wrap' }}>{text}</p>
        ) : (
          <p className="small muted">Noch kein Text – über das Zahnrad einen schreiben.</p>
        )}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------------ */

/* ------------------------------------------------------------------------ */
/* Kochen                                                                    */
/* ------------------------------------------------------------------------ */

function CookingWidget({ widget }: WidgetProps) {
  const features = useFeatures();
  const recipes = useCookable(features.mealie);

  return (
    <Section title="Was kann ich kochen?" action={<Link to="/kochen" className="small">Alle</Link>}>
      {!features.mealie ? (
        <p className="small muted">Dafür muss <Link to="/einstellungen/mealie">Mealie verbunden</Link> sein.</p>
      ) : recipes.isPending ? <ListSkeleton rows={3} /> : recipes.isError ? (
        <p className="small muted">{recipes.error.message}</p>
      ) : (
        <ul className="list">
          {recipes.data.slice(0, limitOf(widget, 3)).map((recipe) => (
            <li key={recipe.id}><RecipeRow recipe={recipe} /></li>
          ))}
        </ul>
      )}
    </Section>
  );
}

const RENDERERS = {
  cooking: CookingWidget,
  stats: StatsWidget,
  expiring: ExpiringWidget,
  locations: LocationsWidget,
  shopping: ShoppingWidget,
  low_stock: LowStockWidget,
  recent: RecentWidget,
  location_stock: LocationStockWidget,
  note: NoteWidget,
} as const;

export function DashboardWidget(props: WidgetProps) {
  const Renderer = RENDERERS[props.widget.type];
  return <Renderer {...props} />;
}
