import { formatOptionPrice, formatPrice } from '../domain/pricing';
import { useConfigStore } from '../state/configStore';
import { usePricing } from '../state/usePricing';
import { Close } from './icons';

/** Itemised breakdown. Shares the dock's tray with the option cards — never both at once. */
export function PriceBreakdown() {
  const vehicle = useConfigStore((s) => s.vehicle);
  const setPanel = useConfigStore((s) => s.setPanel);
  const requestResetAll = useConfigStore((s) => s.requestResetAll);
  const p = usePricing();
  const fmt = (n: number) => formatPrice(n, p.currency);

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
            const lines = p.lines.filter((l) => l.tab === tab.id);
            return (
              <div key={tab.id} className="breakdown__group">
                <div className="breakdown__row breakdown__row--group">
                  <dt>{tab.label} upgrades</dt>
                  <dd>{lines.length ? `+${fmt(p.tabSubtotals[tab.id])}` : '—'}</dd>
                </div>
                {lines.length === 0 && <p className="breakdown__muted">No options available for this vehicle yet.</p>}
                {lines.map((l) => {
                  const category = vehicle.categories.find((c) => c.id === l.category);
                  return (
                    <div key={l.category} className="breakdown__row breakdown__row--line">
                      <dt>
                        {category?.label}: <span>{l.name}</span>
                      </dt>
                      <dd>{formatOptionPrice(l.price, p.currency)}</dd>
                    </div>
                  );
                })}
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
