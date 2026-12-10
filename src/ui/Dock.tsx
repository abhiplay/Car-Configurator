import { useEffect, useRef } from 'react';
import { formatPrice } from '../domain/pricing';
import type { TabId } from '../domain/types';
import { useConfigStore } from '../state/configStore';
import { isInteriorPreset, useViewerStore } from '../viewer/viewerStore';
import { ChevronDown, ChevronUp, Key } from './icons';
import { EmptyCard, InteriorCard, MirrorsCard, PaintCard, PowerCard, WheelsCard } from './OptionCards';
import { usePricing } from '../state/usePricing';
import { PriceBreakdown } from './PriceBreakdown';

function Tabs() {
  const tabs = useConfigStore((s) => s.vehicle.tabs);
  const active = useConfigStore((s) => s.activeTab);
  const panel = useConfigStore((s) => s.panel);
  const setTab = useConfigStore((s) => s.setTab);
  const setPreset = useViewerStore((s) => s.setPreset);
  const preset = useViewerStore((s) => s.preset);
  const choose = (tab: TabId) => {
    setTab(tab);
    // Interior options are only visible from inside the cabin.
    if (tab === 'interior' && !isInteriorPreset(preset)) setPreset('interior');
    else if (tab !== 'interior' && isInteriorPreset(preset)) setPreset('hero');
  };
  return (
    <div className="tabs" role="tablist" aria-label="Customization categories">
      {tabs.map((t) => {
        const selected = active === t.id && panel === 'options';
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={selected}
            aria-controls="tray-options"
            className={`tab ${active === t.id ? 'tab--active' : ''}`}
            onClick={() => choose(t.id)}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** Sticky pricing: base, upgrades and total, always visible; opens the itemised breakdown. */
function PriceBar() {
  const panel = useConfigStore((s) => s.panel);
  const setPanel = useConfigStore((s) => s.setPanel);
  const p = usePricing();
  const fmt = (n: number) => formatPrice(n, p.currency);
  const open = panel === 'breakdown';
  return (
    <button
      type="button"
      className="price-bar"
      aria-expanded={open}
      aria-controls="tray-breakdown"
      onClick={() => setPanel(open ? 'options' : 'breakdown')}
    >
      <span className="price-bar__label">Total</span>
      <span aria-live="polite" className="price-bar__live">
        <span className="price-bar__total" key={p.total}>
          {fmt(p.total)}
        </span>
      </span>
      <span className="price-bar__meta">
        Base {fmt(p.basePrice)} · Options +{fmt(p.upgradeTotal)}
      </span>
      <span className="price-bar__toggle">{open ? 'Hide breakdown' : 'View breakdown'}</span>
    </button>
  );
}

function Tray() {
  const panel = useConfigStore((s) => s.panel);
  const tab = useConfigStore((s) => s.activeTab);
  if (panel === 'collapsed') return null;
  if (panel === 'breakdown') {
    return (
      <div id="tray-breakdown" className="tray tray--breakdown">
        <PriceBreakdown />
      </div>
    );
  }
  return (
    <div id="tray-options" className="tray" role="tabpanel" aria-labelledby={`tab-${tab}`}>
      <div className="cards">
        {tab === 'exterior' && (
          <>
            <PaintCard />
            <WheelsCard />
            <MirrorsCard />
          </>
        )}
        {tab === 'interior' && (
          <>
            <InteriorCard category="seats" title="Seats" />
            <InteriorCard category="dashboard" title="Dashboard Trim" />
            <InteriorCard category="steering" title="Steering Wheel" />
          </>
        )}
        {tab === 'performance' && (
          <>
            <PowerCard />
            <EmptyCard title="Performance upgrades">
              No performance packages are offered for this vehicle yet. They will appear here, with their price, when
              available.
            </EmptyCard>
          </>
        )}
      </div>
    </div>
  );
}

export function Dock() {
  const vehicle = useConfigStore((s) => s.vehicle);
  const panel = useConfigStore((s) => s.panel);
  const setPanel = useConfigStore((s) => s.setPanel);
  const notify = useConfigStore((s) => s.notify);
  const setInsetBottom = useViewerStore((s) => s.setInsetBottom);
  const ref = useRef<HTMLDivElement>(null);

  // Tell the 3D camera how much of the stage the dock covers so the car stays in view.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setInsetBottom(el.getBoundingClientRect().height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [setInsetBottom]);

  const expanded = panel !== 'collapsed';

  return (
    <div className={`dock ${expanded ? 'dock--expanded' : ''}`} ref={ref}>
      <button
        type="button"
        className="dock__toggle"
        onClick={() => setPanel(expanded ? 'collapsed' : 'options')}
        aria-label={expanded ? 'Hide customization panel' : 'Show customization panel'}
        aria-expanded={expanded}
      >
        {expanded ? <ChevronDown /> : <ChevronUp />}
      </button>

      <div className="bar">
        <div className="bar__vehicle">
          <span className="bar__segment">{vehicle.segment}</span>
          <h1 className="bar__name">{vehicle.name}</h1>
        </div>
        <Tabs />
        <div className="bar__end">
          <PriceBar />
          <button
            type="button"
            className="btn btn--dark btn--pill"
            onClick={() =>
              notify(
                'info',
                'Dealer enquiries are not connected in this prototype. Your build is saved as a draft on this device.',
              )
            }
          >
            <Key /> Contact Dealer
          </button>
        </div>
      </div>

      <Tray />
    </div>
  );
}
