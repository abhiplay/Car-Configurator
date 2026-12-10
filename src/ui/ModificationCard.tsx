import { useId, type CSSProperties } from 'react';
import { categoryDef } from '../domain/catalogue';
import { optionHints, type OptionHint } from '../domain/configuration';
import type { CategoryId, PartLocation, VehicleOption } from '../domain/types';
import { useConfigStore } from '../state/configStore';
import { useViewerStore, type CameraPreset } from '../viewer/viewerStore';
import { Check } from './icons';
import { ModThumb } from './ModThumb';
import { Card, SelectedLine } from './OptionCards';
import { useCategory } from './useCategory';

type Note = { text: string; tone: 'muted' | 'info' | 'warn' };

const HINT_TONE: Record<OptionHint['kind'], Note['tone']> = {
  unavailable: 'warn',
  conflict: 'warn',
  locked: 'warn',
  adds: 'info',
  needs: 'muted',
  'required-by': 'muted',
};

/** Parts the camera can frame; engine parts ('hidden') keep the current view. */
function cameraFor(location: PartLocation | undefined): CameraPreset | null {
  return location && location !== 'hidden' ? location : null;
}

/** How (or whether) the option can be previewed on the 3D model. */
function previewNote(option: VehicleOption, missing: string[]): string | null {
  if (option.visual.kind !== 'mod') return null;
  if (option.visual.variant === null) return 'Not shown in 3D';
  if (missing.includes(option.visual.component)) return '3D preview unavailable';
  return null;
}

/**
 * One performance modification group: mutually exclusive options shown as tiles
 * with a thumbnail, short description, price and rule/3D status notes.
 * Choosing applies immediately; confirmations and conflicts open the shared dialogs.
 */
export function ModificationCard({ category }: { category: CategoryId }) {
  const c = useCategory(category);
  const selections = c.selections;
  const def = categoryDef(c.vehicle, category);
  const title = def?.label ?? category;
  const camera = def?.shot ?? cameraFor(def?.location);
  const missing = useViewerStore((s) => s.missingComponents);
  const setPreset = useViewerStore((s) => s.setPreset);
  const baseId = useId();

  // Cheap (2–3 options × a handful of rules), so derived on every render.
  const tiles = c.options.map((o) => ({
    option: o,
    hints: optionHints(c.vehicle, selections, o.id),
    preview: o.available === false ? null : previewNote(o, missing),
  }));

  // When every tile has the same 3D note, say it once for the card instead.
  const sharedPreview =
    tiles.length > 0 && tiles.every((t) => t.preview && t.preview === tiles[0].preview) ? tiles[0].preview : null;

  const choose = (o: VehicleOption) => {
    if (o.available === false) return;
    c.select(o.id);
    // Fly to the part whenever a change goes through (or awaits confirmation), not when blocked.
    // `kick` swings the camera out and back if it is already on this shot, so every pick moves it.
    const s = useConfigStore.getState();
    const accepted = s.selections[category] === o.id || s.pending?.optionId === o.id;
    if (accepted && camera) setPreset(camera, { kick: true });
  };

  return (
    <Card
      title={title}
      category={category}
      className="card--mod"
      aside={sharedPreview && <span className="card__badge">{sharedPreview}</span>}
    >
      {/* Like the Wheels card, the selected tile carries the state; the line is kept for screen readers. */}
      <div className="sr-only">
        <SelectedLine option={c.selected} price={c.selected ? c.price(c.selected) : ''} />
      </div>
      <div
        role="radiogroup"
        aria-label={title}
        className="mod-row"
        style={{ '--cols': Math.max(2, Math.min(3, tiles.length)) } as CSSProperties}
      >
        {tiles.map(({ option: o, hints, preview }, i) => {
          const id = `${baseId}-${i}`;
          const selected = c.selectedId === o.id;
          const unavailable = o.available === false;
          const v = o.visual.kind === 'mod' ? o.visual : null;
          const notes: Note[] = hints.map((h) => ({ text: h.text, tone: HINT_TONE[h.kind] }));
          if (preview && !sharedPreview) notes.push({ text: preview, tone: 'muted' });
          const described = [o.description && `${id}-desc`, notes.length > 0 && `${id}-notes`].filter(Boolean);
          return (
            <label
              key={o.id}
              className={`mod ${selected ? 'is-selected' : ''} ${unavailable ? 'is-unavailable' : ''}`}
            >
              <input
                type="radio"
                name={`mod-${category}`}
                className="sr-only"
                value={o.id}
                checked={selected}
                // Unavailable options stay focusable so their status can be read, but can't be chosen.
                aria-disabled={unavailable || undefined}
                aria-labelledby={`${id}-name ${id}-price`}
                aria-describedby={described.length ? described.join(' ') : undefined}
                onChange={() => choose(o)}
                // Clicking the part that's already fitted still shows it on the car.
                onClick={() => selected && camera && setPreset(camera, { kick: true })}
              />
              <span className="mod__tile">
                {v && (
                  <ModThumb
                    component={v.component}
                    variant={v.variant}
                    color={v.color}
                    upgraded={c.vehicle.defaults[category] !== o.id}
                  />
                )}
                <Check className="mod__check" width={12} height={12} />
              </span>
              <span id={`${id}-name`} className="mod__name" title={o.name}>
                {o.name}
              </span>
              {o.description && (
                <span id={`${id}-desc`} className="mod__desc" title={o.description}>
                  {o.description}
                </span>
              )}
              <span id={`${id}-price`} className={`price-tag ${o.price === 0 ? 'price-tag--included' : ''}`}>
                {c.price(o)}
              </span>
              {notes.length > 0 && (
                <span id={`${id}-notes`} className="mod__notes" title={notes.map((n) => n.text).join(' · ')}>
                  {notes.map((n) => (
                    <span key={n.text} className={`mod__note mod__note--${n.tone}`}>
                      {n.text}
                      <span className="sr-only">. </span>
                    </span>
                  ))}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </Card>
  );
}
