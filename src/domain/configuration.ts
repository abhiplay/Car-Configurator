import { getOption } from './catalogue';
import { CATEGORY_IDS, type CategoryId, type Selections, type Vehicle, type VehicleOption } from './types';

export type SelectionResult =
  /** Selection is valid and can be applied immediately. */
  | { status: 'applied'; next: Selections }
  /** Selection needs other options added; the user must confirm the extra cost. */
  | {
      status: 'needs-confirmation';
      next: Selections;
      additions: VehicleOption[];
      extraCost: number;
      reason: string;
    }
  /** Selection conflicts with the current configuration and cannot be applied. */
  | { status: 'blocked'; conflicts: VehicleOption[]; reason: string; alternatives: VehicleOption[] }
  | { status: 'invalid'; reason: string };

/**
 * Configuration engine: validate a single-option change against the vehicle's
 * compatibility rules. Pure — returns the proposed next state, never mutates.
 */
export function selectOption(
  vehicle: Vehicle,
  current: Selections,
  category: CategoryId,
  optionId: string,
): SelectionResult {
  const option = getOption(vehicle, optionId);
  if (!option || option.category !== category) {
    return { status: 'invalid', reason: `"${optionId}" is not available for ${category}.` };
  }

  const next: Selections = { ...current, [category]: optionId };

  // Exclusions — in either direction — against options in *other* categories.
  const conflicts = exclusionConflicts(vehicle, next, category);
  if (conflicts.length > 0) {
    const reason =
      vehicle.rules.find(
        (r) =>
          r.kind === 'excludes' &&
          (r.optionId === optionId || r.excludes.includes(optionId)),
      )?.reason ?? 'This option is not compatible with your current selection.';
    const alternatives = vehicle.options.filter(
      (o) =>
        o.category === category &&
        o.id !== optionId &&
        exclusionConflicts(vehicle, { ...current, [category]: o.id }, category).length === 0,
    );
    return { status: 'blocked', conflicts, reason, alternatives };
  }

  // Requirements — resolve transitively-free (single level) for the MVP.
  const additions: VehicleOption[] = [];
  const reasons: string[] = [];
  for (const rule of vehicle.rules) {
    if (rule.kind !== 'requires' || rule.optionId !== optionId) continue;
    const required = getOption(vehicle, rule.requires);
    if (!required) continue;
    if (next[required.category] !== required.id) {
      next[required.category] = required.id;
      additions.push(required);
      reasons.push(rule.reason);
    }
  }

  if (additions.length > 0) {
    // Never silently add a paid option: compute the full price impact for the user.
    const extraCost = additions.reduce((sum, a) => {
      const replaced = getOption(vehicle, current[a.category]);
      return sum + a.price - (replaced?.price ?? 0);
    }, 0);
    return { status: 'needs-confirmation', next, additions, extraCost, reason: reasons.join(' ') };
  }

  return { status: 'applied', next };
}

function exclusionConflicts(vehicle: Vehicle, sel: Selections, changed: CategoryId): VehicleOption[] {
  const changedId = sel[changed];
  const selectedIds = new Set(CATEGORY_IDS.filter((c) => c !== changed).map((c) => sel[c]));
  const conflictIds = new Set<string>();
  for (const rule of vehicle.rules) {
    if (rule.kind !== 'excludes') continue;
    if (rule.optionId === changedId) {
      rule.excludes.filter((id) => selectedIds.has(id)).forEach((id) => conflictIds.add(id));
    } else if (rule.excludes.includes(changedId) && selectedIds.has(rule.optionId)) {
      conflictIds.add(rule.optionId);
    }
  }
  return [...conflictIds].map((id) => getOption(vehicle, id)).filter((o): o is VehicleOption => !!o);
}

export function resetCategory(vehicle: Vehicle, current: Selections, category: CategoryId): Selections {
  return { ...current, [category]: vehicle.defaults[category] };
}

export function resetAll(vehicle: Vehicle): Selections {
  return { ...vehicle.defaults };
}

export function isDefault(vehicle: Vehicle, sel: Selections, category?: CategoryId): boolean {
  const cats = category ? [category] : CATEGORY_IDS;
  return cats.every((c) => sel[c] === vehicle.defaults[c]);
}

/**
 * Restore a saved configuration safely: any option ID that no longer exists
 * (or belongs to another category) falls back to the vehicle default and is reported.
 */
export function sanitizeSelections(
  vehicle: Vehicle,
  raw: unknown,
): { selections: Selections; dropped: CategoryId[] } {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<CategoryId, unknown>>;
  const selections = { ...vehicle.defaults };
  const dropped: CategoryId[] = [];
  for (const category of CATEGORY_IDS) {
    const id = input[category];
    if (id === undefined) continue;
    const option = typeof id === 'string' ? getOption(vehicle, id) : undefined;
    if (option && option.category === category) selections[category] = option.id;
    else dropped.push(category);
  }
  return { selections, dropped };
}
