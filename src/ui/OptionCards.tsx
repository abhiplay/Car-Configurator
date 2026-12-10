import type { CSSProperties, ReactNode } from 'react';
import { getOption, optionsFor } from '../domain/catalogue';
import { isDefault } from '../domain/configuration';
import { formatOptionPrice } from '../domain/pricing';
import type { CategoryId, VehicleOption } from '../domain/types';
import { useConfigStore } from '../state/configStore';
import { Check } from './icons';
import { WheelThumb } from './WheelThumb';
import { useViewerStore } from '../viewer/viewerStore';

function useCategory(category: CategoryId) {
  const vehicle = useConfigStore((s) => s.vehicle);
  const selectedId = useConfigStore((s) => s.selections[category]);
  const select = useConfigStore((s) => s.select);
  const selections = useConfigStore((s) => s.selections);
  return {
    vehicle,
    options: optionsFor(vehicle, category),
    selected: getOption(vehicle, selectedId),
    selectedId,
    select: (id: string) => select(category, id),
    isDefault: isDefault(vehicle, selections, category),
    price: (o: VehicleOption) => formatOptionPrice(o.price, vehicle.currency),
  };
}

export function Card({
  title,
  category,
  aside,
  children,
  className = '',
}: {
  title: string;
  category?: CategoryId;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const resetCategory = useConfigStore((s) => s.resetCategory);
  const vehicle = useConfigStore((s) => s.vehicle);
  const selections = useConfigStore((s) => s.selections);
  const canReset = category ? !isDefault(vehicle, selections, category) : false;
  const headingId = `card-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section className={`card ${className}`} aria-labelledby={headingId}>
      <header className="card__header">
        <h3 id={headingId} className="card__title">
          {title}
        </h3>
        {aside}
        {category && (
          <button
            type="button"
            className="card__reset"
            onClick={() => resetCategory(category)}
            disabled={!canReset}
            aria-label={`Reset ${title.toLowerCase()} to standard`}
          >
            Reset
          </button>
        )}
      </header>
      {children}
    </section>
  );
}

/** Selected option name and its additional price, announced on change. */
function SelectedLine({ option, price }: { option?: VehicleOption; price: string }) {
  if (!option) return null;
  return (
    <p className="card__selected" aria-live="polite">
      <span>{option.name}</span>
      <span className={`price-tag ${option.price === 0 ? 'price-tag--included' : ''}`}>{price}</span>
    </p>
  );
}

export function PaintCard() {
  const c = useCategory('paint');
  const groups = [...new Set(c.options.map((o) => o.group ?? 'Colours'))];
  return (
    <Card title="Paint" category="paint">
      <SelectedLine option={c.selected} price={c.selected ? c.price(c.selected) : ''} />
      <div role="radiogroup" aria-label="Paint colour" className="swatch-groups">
        {groups.map((group) => (
          <div key={group} className="swatch-group">
            <p className="swatch-group__label">{group} Color</p>
            <div className="swatch-row">
              {c.options
                .filter((o) => (o.group ?? 'Colours') === group)
                .map((o) => {
                  const v = o.visual.kind === 'paint' ? o.visual : null;
                  return (
                    <label key={o.id} className="swatch" data-tip={`${o.name} · ${c.price(o)}`}>
                      <input
                        type="radio"
                        name="paint"
                        className="sr-only"
                        value={o.id}
                        checked={c.selectedId === o.id}
                        onChange={() => c.select(o.id)}
                      />
                      <span
                        className={`swatch__dot ${v?.finish === 'metallic' ? 'swatch__dot--metallic' : ''}`}
                        style={{ '--swatch': v?.color } as CSSProperties}
                      >
                        <Check className="swatch__check" width={12} height={12} />
                      </span>
                      <span className="sr-only">{o.name}, </span>
                      <span className="swatch__price">{c.price(o)}</span>
                    </label>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function WheelsCard() {
  const c = useCategory('wheels');
  return (
    <Card title="Wheels" category="wheels">
      <div role="radiogroup" aria-label="Wheels" className="wheel-row">
        {c.options.map((o) => {
          const v = o.visual.kind === 'wheel' ? o.visual : null;
          const selected = c.selectedId === o.id;
          return (
            <label key={o.id} className={`wheel-option ${selected ? 'is-selected' : ''}`}>
              <input
                type="radio"
                name="wheels"
                className="sr-only"
                value={o.id}
                checked={selected}
                onChange={() => c.select(o.id)}
              />
              <span className="wheel-option__thumb">
                {v && <WheelThumb style={v.style} rimColor={v.rimColor} size={selected ? 84 : 72} />}
                <Check className="wheel-option__check" width={12} height={12} />
              </span>
              <span className="wheel-option__name">{o.name}</span>
              <span className={`price-tag ${o.price === 0 ? 'price-tag--included' : ''}`}>{c.price(o)}</span>
            </label>
          );
        })}
      </div>
    </Card>
  );
}

export function MirrorsCard() {
  const c = useCategory('mirrors');
  const paintId = useConfigStore((s) => s.selections.paint);
  const paint = getOption(c.vehicle, paintId);
  const paintColor = paint?.visual.kind === 'paint' ? paint.visual.color : '#ddd';
  return (
    <Card title="Side Mirrors" category="mirrors">
      <SelectedLine option={c.selected} price={c.selected ? c.price(c.selected) : ''} />
      <div role="radiogroup" aria-label="Side mirror finish" className="finish-row">
        {c.options.map((o) => {
          const finish = o.visual.kind === 'mirror' ? o.visual.finish : 'body-colour';
          return (
            <label key={o.id} className="finish">
              <input
                type="radio"
                name="mirrors"
                className="sr-only"
                value={o.id}
                checked={c.selectedId === o.id}
                onChange={() => c.select(o.id)}
              />
              <span
                className={`finish__tile finish__tile--${finish}`}
                style={finish === 'body-colour' ? ({ '--swatch': paintColor } as CSSProperties) : undefined}
              >
                <Check className="swatch__check" width={12} height={12} />
              </span>
              <span className="finish__name">{o.name}</span>
              <span className={`price-tag ${o.price === 0 ? 'price-tag--included' : ''}`}>{c.price(o)}</span>
            </label>
          );
        })}
      </div>
    </Card>
  );
}

export function PowerCard() {
  const specs = useConfigStore((s) => s.vehicle.specs);
  const unverified = specs.some((s) => s.source !== 'brief-example');
  return (
    <Card title="Power" className="card--spec">
      <dl className="spec-list">
        {specs.map((s) => (
          <div key={s.id} className="spec-list__row">
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>
      {unverified && <p className="card__note">Design placeholder figures — not verified specifications.</p>}
    </Card>
  );
}

export function EmptyCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card title={title} className="card--empty">
      <p className="card__empty-text">{children}</p>
    </Card>
  );
}

/**
 * Interior surfaces (seats, dashboard trim, steering wheel): material samples with
 * the surface type shown, since colour alone doesn't say alcantara vs leather.
 */
export function InteriorCard({ category, title }: { category: CategoryId; title: string }) {
  const c = useCategory(category);
  const setPreset = useViewerStore((s) => s.setPreset);
  const preset = useViewerStore((s) => s.preset);
  // Bring the part being changed into view.
  const view = category === 'seats' ? 'seats' : 'interior';
  return (
    <Card title={title} category={category}>
      <SelectedLine option={c.selected} price={c.selected ? c.price(c.selected) : ''} />
      <div role="radiogroup" aria-label={title} className="finish-row">
        {c.options.map((o) => {
          const v = o.visual.kind === 'interior' ? o.visual : null;
          return (
            <label key={o.id} className="finish">
              <input
                type="radio"
                name={category}
                className="sr-only"
                value={o.id}
                checked={c.selectedId === o.id}
                onChange={() => {
                  if (preset !== view) setPreset(view);
                  c.select(o.id);
                }}
              />
              <span
                className={`finish__tile finish__tile--${v?.surface ?? 'satin'}`}
                style={{ '--swatch': v?.color } as CSSProperties}
              >
                <Check className="swatch__check" width={12} height={12} />
              </span>
              <span className="finish__name">{o.name}</span>
              <span className={`price-tag ${o.price === 0 ? 'price-tag--included' : ''}`}>{c.price(o)}</span>
            </label>
          );
        })}
      </div>
    </Card>
  );
}
