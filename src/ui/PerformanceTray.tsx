import { categoriesInSection, sectionsFor } from '../domain/catalogue';
import { useConfigStore } from '../state/configStore';
import { ModificationCard } from './ModificationCard';
import { EmptyCard, PowerCard } from './OptionCards';
import { SlideRow } from './SlideRow';

/** Section that also shows the factory power figures (mods never change them here). */
const SPECS_SECTION = 'engine';

/**
 * Performance tab: section chips (Aerodynamics, Exhaust, …) above one
 * ModificationCard per modification group in the active section.
 */
export function PerformanceTray() {
  const vehicle = useConfigStore((s) => s.vehicle);
  const selections = useConfigStore((s) => s.selections);
  const stored = useConfigStore((s) => s.activeSection.performance);
  const setSection = useConfigStore((s) => s.setSection);

  const sections = sectionsFor(vehicle, 'performance');
  const active = sections.find((s) => s.id === stored) ?? sections[0];
  if (!active) {
    return (
      <div className="cards">
        <PowerCard />
      </div>
    );
  }
  const categories = categoriesInSection(vehicle, active.id);

  return (
    <div className="perf">
      <div className="chips" role="group" aria-label="Performance sections">
        {sections.map((s) => {
          const changed = categoriesInSection(vehicle, s.id).filter(
            (c) => selections[c.id] !== vehicle.defaults[c.id],
          ).length;
          return (
            <button
              key={s.id}
              type="button"
              className="chip"
              aria-pressed={s.id === active.id}
              aria-controls="perf-cards"
              onClick={() => setSection('performance', s.id)}
            >
              {s.label}
              {changed > 0 && (
                <>
                  <span className="chip__count" aria-hidden>
                    {changed}
                  </span>
                  <span className="sr-only">, {changed} changed</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Keyed by section so each section starts at its first card. */}
      <SlideRow
        key={active.id}
        variant="cards"
        noun={`${active.label.toLowerCase()} options`}
        resetKey={active.id}
        id="perf-cards"
        className="cards cards--scroll"
        role="region"
        aria-label={`${active.label} modifications`}
      >
        {active.id === SPECS_SECTION && <PowerCard />}
        {categories.map((c) => (
          <ModificationCard key={c.id} category={c.id} />
        ))}
        {categories.length === 0 && (
          <EmptyCard title={active.label}>No modifications are offered in this section yet.</EmptyCard>
        )}
      </SlideRow>
    </div>
  );
}
