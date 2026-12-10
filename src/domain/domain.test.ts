import { describe, expect, it } from 'vitest';
import { gtrNismo } from '../data/gtrNismo';
import {
  isDefault,
  resetAll,
  resetCategory,
  sanitizeSelections,
  selectOption,
} from './configuration';
import { formatOptionPrice, formatPrice, priceConfiguration } from './pricing';
import type { Selections, Vehicle } from './types';

const v = gtrNismo;

function apply(sel: Selections, category: keyof Selections, id: string): Selections {
  const r = selectOption(v, sel, category, id);
  if (r.status !== 'applied') throw new Error(`expected applied, got ${r.status}`);
  return r.next;
}

describe('pricing engine', () => {
  it('defaults cost the base price only', () => {
    const p = priceConfiguration(v, v.defaults);
    expect(p.total).toBe(122_985);
    expect(p.upgradeTotal).toBe(0);
  });

  it('matches the worked example in the brief', () => {
    let sel = v.defaults;
    sel = apply(sel, 'paint', 'paint-metallic-blue');
    sel = apply(sel, 'wheels', 'wheels-premium-alloy');
    sel = apply(sel, 'mirrors', 'mirrors-carbon-fibre');
    const p = priceConfiguration(v, sel);
    expect(p.upgradeTotal).toBe(4_500);
    expect(p.total).toBe(127_485);
    expect(p.tabSubtotals).toEqual({ exterior: 4_500, interior: 0, performance: 0 });
    expect(p.lines.filter((l) => l.tab === 'exterior').map((l) => l.price)).toEqual([1_200, 2_500, 800]);
  });

  it('itemises interior upgrades under their own subtotal', () => {
    let sel = apply(v.defaults, 'seats', 'seats-tan-leather');
    sel = apply(sel, 'dashboard', 'dashboard-nismo-red');
    sel = apply(sel, 'steering', 'steering-red-alcantara');
    sel = apply(sel, 'paint', 'paint-metallic-blue');
    const p = priceConfiguration(v, sel);
    expect(p.tabSubtotals).toEqual({ exterior: 1_200, interior: 1_800 + 700 + 400, performance: 0 });
    expect(p.total).toBe(122_985 + 1_200 + 2_900);
    expect(p.lines.filter((l) => l.tab === 'interior').map((l) => l.category)).toEqual(['seats', 'dashboard', 'steering']);
  });

  it('every category has a valid default and every option belongs to a known category', () => {
    for (const c of v.categories) expect(v.options.find((o) => o.id === v.defaults[c.id])?.category).toBe(c.id);
    for (const o of v.options) expect(v.categories.some((c) => c.id === o.category)).toBe(true);
  });

  it('replacing an option removes the old price', () => {
    let sel = apply(v.defaults, 'paint', 'paint-metallic-blue');
    sel = apply(sel, 'paint', 'paint-metallic-red');
    expect(priceConfiguration(v, sel).total).toBe(122_985 + 1_500);
  });

  it('formats option prices as additional cost', () => {
    expect(formatOptionPrice(0, 'USD')).toBe('Included');
    expect(formatOptionPrice(1_200, 'USD')).toBe('+$1,200');
    expect(formatPrice(127_485, 'USD')).toBe('$127,485');
  });

  it('rejects a selection that is not in the catalogue', () => {
    expect(() => priceConfiguration(v, { ...v.defaults, paint: 'nope' })).toThrow();
  });
});

describe('configuration engine', () => {
  it('reset category only touches that category', () => {
    let sel = apply(v.defaults, 'paint', 'paint-metallic-red');
    sel = apply(sel, 'wheels', 'wheels-forged-black');
    const reset = resetCategory(v, sel, 'paint');
    expect(reset.paint).toBe(v.defaults.paint);
    expect(reset.wheels).toBe('wheels-forged-black');
  });

  it('reset all restores defaults', () => {
    const sel = apply(v.defaults, 'mirrors', 'mirrors-carbon-fibre');
    expect(isDefault(v, sel)).toBe(false);
    expect(isDefault(v, resetAll(v))).toBe(true);
  });

  it('rejects options from the wrong category', () => {
    expect(selectOption(v, v.defaults, 'paint', 'wheels-premium-alloy').status).toBe('invalid');
  });

  it('sanitizes restored configurations', () => {
    const { selections, dropped } = sanitizeSelections(v, {
      paint: 'paint-metallic-red',
      wheels: 'discontinued-wheel',
      mirrors: 42,
    });
    expect(selections).toEqual({ ...v.defaults, paint: 'paint-metallic-red' });
    expect(dropped).toEqual(['wheels', 'mirrors']);
    // Drafts saved before interior options existed restore with interior defaults.
    expect(sanitizeSelections(v, { paint: 'paint-metallic-red' }).selections.seats).toBe(v.defaults.seats);
    expect(sanitizeSelections(v, null).selections).toEqual(v.defaults);
  });
});

describe('compatibility rules (fixture only — the real catalogue has none)', () => {
  const fixture: Vehicle = {
    ...v,
    rules: [
      {
        kind: 'excludes',
        optionId: 'mirrors-carbon-fibre',
        excludes: ['paint-metallic-red'],
        reason: 'Fixture: carbon mirrors are unavailable with red paint.',
      },
      {
        kind: 'requires',
        optionId: 'wheels-forged-black',
        requires: 'mirrors-gloss-black',
        reason: 'Fixture: forged wheels require gloss black mirrors.',
      },
    ],
  };

  it('blocks excluded combinations in both directions and offers alternatives', () => {
    const red = selectOption(fixture, fixture.defaults, 'paint', 'paint-metallic-red');
    expect(red.status).toBe('applied');
    if (red.status !== 'applied') return;
    const blocked = selectOption(fixture, red.next, 'mirrors', 'mirrors-carbon-fibre');
    expect(blocked.status).toBe('blocked');
    if (blocked.status === 'blocked') {
      expect(blocked.conflicts.map((c) => c.id)).toEqual(['paint-metallic-red']);
      expect(blocked.alternatives.map((a) => a.id)).toEqual(['mirrors-standard', 'mirrors-gloss-black']);
    }
    const carbon = selectOption(fixture, fixture.defaults, 'mirrors', 'mirrors-carbon-fibre');
    if (carbon.status !== 'applied') throw new Error();
    expect(selectOption(fixture, carbon.next, 'paint', 'paint-metallic-red').status).toBe('blocked');
  });

  it('asks for confirmation and states the cost when a paid dependency is added', () => {
    const r = selectOption(fixture, fixture.defaults, 'wheels', 'wheels-forged-black');
    expect(r.status).toBe('needs-confirmation');
    if (r.status === 'needs-confirmation') {
      expect(r.additions.map((a) => a.id)).toEqual(['mirrors-gloss-black']);
      expect(r.extraCost).toBe(400);
      expect(r.next.mirrors).toBe('mirrors-gloss-black');
      expect(r.next.wheels).toBe('wheels-forged-black');
    }
  });
});
