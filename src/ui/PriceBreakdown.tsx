import { Fragment } from 'react';
import { formatOptionPrice, formatPrice, type PriceLine } from '../domain/pricing';
import type { SectionId } from '../domain/types';
import { useConfigStore } from '../state/configStore';
import { usePricing } from '../state/usePricing';
import { GTR_MODEL, STAR_RIM } from '../viewer/gtrModel';
import { Close } from './icons';

/** Itemised breakdown. Shares the dock's tray with the option cards — never both at once. */
export function PriceBreakdown() {
  const vehicle = useConfigStore((s) => s.vehicle);
  const setPanel = useConfigStore((s) => s.setPanel);
  const requestResetAll = useConfigStore((s) => s.requestResetAll);
  const p = usePricing();
  const fmt = (n: number) => formatPrice(n, p.currency);
  const sectionLabel = (id: SectionId) => vehicle.sections.find((s) => s.id === id)?.label ?? id;

  /** Lines without a section stay as one group; sectioned lines follow the catalogue's section order. */
  const groupBySection = (lines: PriceLine[]) => {
    const groups: { section?: SectionId; lines: PriceLine[] }[] = [];
    const plain = lines.filter((l) => !l.section);
    if (plain.length) groups.push({ lines: plain });
    for (const s of vehicle.sections) {
      const inSection = lines.filter((l) => l.section === s.id);
      if (inSection.length) groups.push({ section: s.id, lines: inSection });
    }
    return groups;
  };

  return (
    <section className="breakdown" aria-labelledby="breakdown-title">
      <header className="breakdown__header">
        <h2 id="breakdown-title">Price breakdown</h2>
        <button type="button" className="icon-btn" onClick={() => setPanel('options')} aria-label="Close price breakdown">
          <Close />
        </button>
      </header>

      <div className="breakdown__body">
        <dl className="breakdown__list">
          <div className="breakdown__row breakdown__row--base">
            <dt>{vehicle.name} — base vehicle</dt>
            <dd>{fmt(p.basePrice)}</dd>
          </div>

          {vehicle.tabs.map((tab) => {
            const all = p.lines.filter((l) => l.tab === tab.id);
            // Sectioned tabs (Performance) have many groups; list only the paid modifications there.
            const sectioned = all.some((l) => l.section);
            const lines = sectioned ? all.filter((l) => l.price > 0) : all;
            return (
              <div key={tab.id} className="breakdown__group">
                <div className="breakdown__row breakdown__row--group">
                  <dt>{tab.label} upgrades</dt>
                  <dd>{all.length ? `+${fmt(p.tabSubtotals[tab.id])}` : '—'}</dd>
                </div>
                {all.length === 0 && <p className="breakdown__muted">No options available for this vehicle yet.</p>}
                {sectioned && lines.length === 0 && (
                  <p className="breakdown__muted">Factory specification — no modifications selected.</p>
                )}
                {/* Tabs with sections (Performance) list their lines under each section label. */}
                {groupBySection(lines).map((group) => (
                  <Fragment key={group.section ?? '_'}>
                    {group.section && (
                      <div className="breakdown__row breakdown__row--section">
                        <dt>{sectionLabel(group.section)}</dt>
                        <dd>
                          {formatOptionPrice(
                            group.lines.reduce((sum, l) => sum + l.price, 0),
                            p.currency,
                          )}
                        </dd>
                      </div>
                    )}
                    {group.lines.map((l) => {
                      const category = vehicle.categories.find((c) => c.id === l.category);
                      return (
                        <div
                          key={l.category}
                          className={`breakdown__row breakdown__row--line ${group.section ? 'breakdown__row--nested' : ''}`}
                        >
                          <dt>
                            {category?.label}: <span>{l.name}</span>
                          </dt>
                          <dd>{formatOptionPrice(l.price, p.currency)}</dd>
                        </div>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            );
          })}

          {p.fees.map((f) => (
            <div key={f.label} className="breakdown__row">
              <dt>{f.label}</dt>
              <dd>{fmt(f.amount)}</dd>
            </div>
          ))}
        </dl>

        <div className="breakdown__total">
          <span>Total vehicle price</span>
          <strong>{fmt(p.total)}</strong>
        </div>
        <p className="breakdown__muted">
          {p.fees.length === 0 && 'Taxes and fees are not included. '}
          Prices are illustrative and must be confirmed by the dealer before any quotation.
        </p>

        {/* 3D model credits: both models are CC BY 4.0, which requires attribution where they are shown. */}
        <p className="breakdown__credit">
          3D models:{' '}
          {[GTR_MODEL.credit, STAR_RIM.credit].map((c, i) => (
            <Fragment key={c.source}>
              {i > 0 && '; '}
              <a href={c.source} target="_blank" rel="noreferrer">
                “{c.title}”
              </a>{' '}
              by {c.author},{' '}
              <a href={c.licenseUrl} target="_blank" rel="noreferrer">
                {c.license}
              </a>
            </Fragment>
          ))}
          ; colours and rim size modified.
        </p>

        <div className="breakdown__actions">
          <button type="button" className="btn btn--ghost" onClick={requestResetAll}>
            Reset all
          </button>
          <button type="button" className="btn btn--dark" onClick={() => setPanel('options')}>
            Back to options
          </button>
        </div>
      </div>
    </section>
  );
}
