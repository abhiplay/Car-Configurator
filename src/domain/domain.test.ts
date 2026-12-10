import { describe, expect, it } from 'vitest';
import { gtrNismo } from '../data/gtrNismo';
import {
  isDefault,
  optionHints,
  resetAll,
  resetCategory,
  sanitizeSelections,
  selectOption,
} from './configuration';
import { formatOptionPrice, formatPrice, priceConfiguration } from './pricing';
import type { Selections, Vehicle } from './types';

const v = gtrNismo;

function apply(sel: Selections, category: string, id: string): Selections {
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

describe('wheels', () => {
  it('Star Alloy replaces the previous wheel price', () => {
    let sel = apply(v.defaults, 'wheels', 'wheels-premium-alloy');
    sel = apply(sel, 'wheels', 'wheels-star-alloy');
    const p = priceConfiguration(v, sel);
    expect(p.total).toBe(122_985 + 3_200);
    expect(p.tabSubtotals.exterior).toBe(3_200);
  });
});

describe('performance modifications', () => {
  it('matches the brief\'s performance example ($131,085)', () => {
    let sel = v.defaults;
    sel = apply(sel, 'paint', 'paint-metallic-blue');
    sel = apply(sel, 'wheels', 'wheels-premium-alloy');
    sel = apply(sel, 'wing', 'wing-ducktail');
    sel = apply(sel, 'skirts', 'skirts-extended');
    sel = apply(sel, 'exhaust', 'exhaust-sport');
    const p = priceConfiguration(v, sel);
    expect(p.tabSubtotals).toEqual({ exterior: 3_700, interior: 0, performance: 4_400 });
    expect(p.total).toBe(131_085);
    const wing = p.lines.find((l) => l.category === 'wing');
    expect(wing).toMatchObject({ tab: 'performance', section: 'aero', price: 1_500 });
  });

  it('replacing a spoiler charges only the new one', () => {
    let sel = apply(v.defaults, 'wing', 'wing-ducktail');
    sel = apply(sel, 'wing', 'wing-gt');
    const p = priceConfiguration(v, sel);
    expect(p.tabSubtotals.performance).toBe(2_000);
    expect(p.lines.filter((l) => l.price > 0).map((l) => l.optionId)).toEqual(['wing-gt']);
  });

  it('compatible modifications from different groups coexist', () => {
    let sel = apply(v.defaults, 'canards', 'canards-carbon');
    sel = apply(sel, 'suspension', 'suspension-coilovers');
    sel = apply(sel, 'calipers', 'calipers-red');
    sel = apply(sel, 'bodykit', 'bodykit-track');
    expect(priceConfiguration(v, sel).tabSubtotals.performance).toBe(600 + 3_600 + 700 + 5_200);
  });

  it('asks before adding the dependencies of upgraded turbos and states the extra cost', () => {
    const r = selectOption(v, v.defaults, 'turbo', 'turbo-upgraded');
    expect(r.status).toBe('needs-confirmation');
    if (r.status !== 'needs-confirmation') return;
    expect(r.additions.map((a) => a.id).sort()).toEqual(['cooling-uprated', 'ecu-stage1']);
    expect(r.extraCost).toBe(3_900);
    expect(priceConfiguration(v, r.next).tabSubtotals.performance).toBe(7_500 + 3_900);
  });

  it('does not ask again when the dependency is already fitted', () => {
    const sel = apply(v.defaults, 'ecu', 'ecu-stage1');
    expect(selectOption(v, sel, 'exhaust', 'exhaust-performance').status).toBe('applied');
  });

  it('blocks removing an option another modification depends on', () => {
    let sel = apply(v.defaults, 'ecu', 'ecu-stage1');
    sel = apply(sel, 'exhaust', 'exhaust-performance');
    const r = selectOption(v, sel, 'ecu', 'ecu-standard');
    expect(r.status).toBe('blocked');
    if (r.status === 'blocked') expect(r.conflicts.map((c) => c.id)).toEqual(['exhaust-performance']);
  });

  it('blocks the track kit while individual aero parts are fitted, and offers only real alternatives', () => {
    const sel = apply(v.defaults, 'skirts', 'skirts-extended');
    const r = selectOption(v, sel, 'bodykit', 'bodykit-track');
    expect(r.status).toBe('blocked');
    if (r.status !== 'blocked') return;
    expect(r.conflicts.map((c) => c.id)).toEqual(['skirts-extended']);
    expect(r.alternatives.map((a) => a.id)).toEqual([]); // 'No Body Kit' is already selected
    // …and the other way round.
    const kit = apply(v.defaults, 'bodykit', 'bodykit-track');
    expect(selectOption(v, kit, 'splitter', 'splitter-extended').status).toBe('blocked');
  });

  it('restores saved drafts only in a valid, orderable state', () => {
    const { selections, dropped } = sanitizeSelections(v, {
      brakes: 'brakes-ceramic', // not available
      turbo: 'turbo-upgraded', // requires Stage 1 ECU + cooling, neither saved
      bodykit: 'bodykit-track',
      splitter: 'splitter-extended', // excluded by the track kit
      wing: 'wing-gt',
    });
    expect(selections.brakes).toBe('brakes-standard');
    expect(selections.turbo).toBe('turbo-standard');
    expect(selections.bodykit).toBe('bodykit-track');
    expect(selections.splitter).toBe('splitter-factory');
    expect(selections.wing).toBe('wing-gt');
    expect(dropped.sort()).toEqual(['brakes', 'splitter', 'turbo']);
    expect(() => priceConfiguration(v, selections)).not.toThrow();
  });

  it('blocked dialogs only offer alternatives that would go through', () => {
    const kit = apply(v.defaults, 'bodykit', 'bodykit-track');
    const r = selectOption(v, kit, 'splitter', 'splitter-extended');
    expect(r.status).toBe('blocked');
    // The factory splitter is already selected, so it is not offered as an "alternative".
    if (r.status === 'blocked') expect(r.alternatives).toEqual([]);
  });

  it('refuses options that are not available to order', () => {
    expect(selectOption(v, v.defaults, 'brakes', 'brakes-ceramic').status).toBe('invalid');
  });

  it('every performance group belongs to a known section', () => {
    for (const c of v.categories.filter((c) => c.tab === 'performance')) {
      expect(v.sections.some((s) => s.id === c.section && s.tab === 'performance')).toBe(true);
    }
  });
});

describe('option hints', () => {
  const kinds = (sel: Selections, id: string) => optionHints(v, sel, id).map((h) => h.kind);
  const text = (sel: Selections, id: string) => optionHints(v, sel, id).map((h) => h.text);

  it('flags unavailable options', () => {
    expect(optionHints(v, v.defaults, 'brakes-ceramic')).toEqual([{ kind: 'unavailable', text: 'Unavailable' }]);
  });

  it('lists the options a requirement will add, and only the missing ones', () => {
    expect(text(v.defaults, 'turbo-upgraded')).toEqual(['Adds Stage 1 ECU Tune and Uprated Intercooler & Radiator']);
    const ecu = apply(v.defaults, 'ecu', 'ecu-stage1');
    expect(text(ecu, 'turbo-upgraded')).toEqual(['Adds Uprated Intercooler & Radiator']);
    expect(text(ecu, 'exhaust-performance')).toEqual(['Needs Stage 1 ECU Tune']);
  });

  it('names the selected option an excluded option conflicts with', () => {
    const kit = apply(v.defaults, 'bodykit', 'bodykit-track');
    expect(text(kit, 'splitter-extended')).toEqual(['Not with Nismo Track Kit']);
    expect(text(kit, 'splitter-factory')).toEqual([]);
    const skirts = apply(v.defaults, 'skirts', 'skirts-extended');
    expect(text(skirts, 'bodykit-track')).toEqual(['Not with Extended Side Skirts']);
  });

  it('explains reverse dependencies on both the fitted and the blocked option', () => {
    let sel = apply(v.defaults, 'ecu', 'ecu-stage1');
    sel = apply(sel, 'exhaust', 'exhaust-performance');
    expect(text(sel, 'ecu-stage1')).toEqual(['Required by Titanium Performance Exhaust']);
    expect(text(sel, 'ecu-standard')).toEqual(['Needed by Titanium Performance Exhaust']);
  });

  it('has no hints for plain options', () => {
    expect(kinds(v.defaults, 'wing-gt')).toEqual([]);
    expect(kinds(v.defaults, 'wing-factory')).toEqual([]);
    expect(optionHints(v, v.defaults, 'nope')).toEqual([]);
  });

  it('always predicts what selecting the option does', () => {
    const turbo = selectOption(v, v.defaults, 'turbo', 'turbo-upgraded');
    if (turbo.status !== 'needs-confirmation') throw new Error('expected confirmation');
    let ecuExhaust = apply(v.defaults, 'ecu', 'ecu-stage1');
    ecuExhaust = apply(ecuExhaust, 'exhaust', 'exhaust-performance');
    const states: Selections[] = [
      v.defaults,
      apply(v.defaults, 'skirts', 'skirts-extended'),
      apply(v.defaults, 'bodykit', 'bodykit-track'),
      apply(v.defaults, 'ecu', 'ecu-stage1'),
      ecuExhaust,
      turbo.next,
    ];
    for (const sel of states) {
      for (const o of v.options.filter((o) => o.visual.kind === 'mod')) {
        if (sel[o.category] === o.id) continue;
        const k = kinds(sel, o.id);
        const status = selectOption(v, sel, o.category, o.id).status;
        const expected =
          status === 'invalid'
            ? k.includes('unavailable')
            : status === 'needs-confirmation'
              ? k.includes('adds')
              : status === 'blocked'
                ? k.includes('conflict') || k.includes('locked')
                : !k.some((x) => x === 'unavailable' || x === 'adds' || x === 'conflict' || x === 'locked');
        expect(expected, `${o.id}: ${status} vs [${k.join(', ')}]`).toBe(true);
      }
    }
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

  it('blocks excluded combinations in both directions and offers only real alternatives', () => {
    const red = selectOption(fixture, fixture.defaults, 'paint', 'paint-metallic-red');
    expect(red.status).toBe('applied');
    if (red.status !== 'applied') return;
    const blocked = selectOption(fixture, red.next, 'mirrors', 'mirrors-carbon-fibre');
    expect(blocked.status).toBe('blocked');
    if (blocked.status === 'blocked') {
      expect(blocked.conflicts.map((c) => c.id)).toEqual(['paint-metallic-red']);
      expect(blocked.alternatives.map((a) => a.id)).toEqual(['mirrors-gloss-black']); // standard is the current choice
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
