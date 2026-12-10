import { categoryIds, getOption } from './catalogue';
import type { CategoryId, Selections, Vehicle, VehicleOption } from './types';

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
  if (option.available === false) {
    return { status: 'invalid', reason: `${option.name} is not available to order yet.` };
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
    // Only offer alternatives that would actually go through (not the current choice,
    // not unavailable, not blocked by another rule).
    const alternatives = vehicle.options.filter((o) => {
      if (o.category !== category || o.id === optionId || o.id === current[category]) return false;
      if (o.available === false) return false;
      if (exclusionConflicts(vehicle, { ...current, [category]: o.id }, category).length > 0) return false;
      return dependantsOf(vehicle, current, current[category], o.id).length === 0;
    });
    return { status: 'blocked', conflicts, reason, alternatives };
  }

  // Reverse dependencies: don't remove an option that another selected option requires.
  const leaving = current[category];
  const dependants: VehicleOption[] = [];
  const dependantReasons: string[] = [];
  for (const rule of vehicle.rules) {
    if (rule.kind !== 'requires' || rule.requires !== leaving || rule.requires === optionId) continue;
    const dependant = getOption(vehicle, rule.optionId);
    if (dependant && next[dependant.category] === dependant.id) {
      dependants.push(dependant);
      dependantReasons.push(rule.reason);
    }
  }
  if (dependants.length > 0) {
    return {
      status: 'blocked',
      conflicts: dependants,
      reason: `${dependantReasons.join(' ')} Remove ${dependants.map((d) => d.name).join(' and ')} first.`,
      alternatives: [],
    };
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
  const selectedIds = new Set(
    categoryIds(vehicle)
      .filter((c) => c !== changed)
      .map((c) => sel[c]),
  );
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

/**
 * A status note for one option, relative to the current configuration. Built from the
 * same rules as `selectOption`, so a hint always predicts what choosing the option does.
 */
export type OptionHint =
  /** Listed but not orderable. Choosing it is refused. */
  | { kind: 'unavailable'; text: string }
  /** Conflicts with options selected in other categories. Choosing it is blocked. */
  | { kind: 'conflict'; options: VehicleOption[]; text: string }
  /** Choosing this would leave an option without something it requires. Choosing it is blocked. */
  | { kind: 'locked'; options: VehicleOption[]; text: string }
  /** Choosing this adds required options. The user is asked to confirm the extra cost. */
  | { kind: 'adds'; options: VehicleOption[]; text: string }
  /** Requires options that are already selected. Informational. */
  | { kind: 'needs'; options: VehicleOption[]; text: string }
  /** This (selected) option is required by another selected option. Informational. */
  | { kind: 'required-by'; options: VehicleOption[]; text: string };

const names = (options: VehicleOption[]) => {
  const n = options.map((o) => o.name);
  return n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
};

/** Rule-based hints for an option given the current selections. Pure. */
export function optionHints(vehicle: Vehicle, current: Selections, optionId: string): OptionHint[] {
  const option = getOption(vehicle, optionId);
  if (!option) return [];
  if (option.available === false) return [{ kind: 'unavailable', text: 'Unavailable' }];

  const category = option.category;
  const isSelected = current[category] === optionId;
  const hints: OptionHint[] = [];

  if (!isSelected) {
    const conflicts = exclusionConflicts(vehicle, { ...current, [category]: optionId }, category);
    if (conflicts.length > 0) hints.push({ kind: 'conflict', options: conflicts, text: `Not with ${names(conflicts)}` });

    const dependants = dependantsOf(vehicle, current, current[category], optionId);
    if (dependants.length > 0) {
      hints.push({ kind: 'locked', options: dependants, text: `Needed by ${names(dependants)}` });
    }
  } else {
    const dependants = dependantsOf(vehicle, current, optionId, undefined);
    if (dependants.length > 0) {
      hints.push({ kind: 'required-by', options: dependants, text: `Required by ${names(dependants)}` });
    }
  }

  const required = vehicle.rules
    .filter((r) => r.kind === 'requires' && r.optionId === optionId)
    .map((r) => (r.kind === 'requires' ? getOption(vehicle, r.requires) : undefined))
    .filter((o): o is VehicleOption => !!o);
  const added = required.filter((r) => current[r.category] !== r.id);
  const fitted = required.filter((r) => current[r.category] === r.id);
  // A blocked option adds nothing, so only describe additions when it can be chosen.
  const blocked = hints.some((h) => h.kind === 'conflict' || h.kind === 'locked');
  if (added.length > 0 && !isSelected && !blocked) {
    hints.push({ kind: 'adds', options: added, text: `Adds ${names(added)}` });
  } else if (fitted.length > 0 && added.length === 0) {
    hints.push({ kind: 'needs', options: fitted, text: `Needs ${names(fitted)}` });
  }

  return hints;
}

/** Selected options (other than `replacement`) that require `optionId`. */
function dependantsOf(
  vehicle: Vehicle,
  current: Selections,
  optionId: string | undefined,
  replacement: string | undefined,
): VehicleOption[] {
  if (!optionId) return [];
  const out: VehicleOption[] = [];
  for (const rule of vehicle.rules) {
    if (rule.kind !== 'requires' || rule.requires !== optionId || rule.requires === replacement) continue;
    const dependant = getOption(vehicle, rule.optionId);
    if (dependant && current[dependant.category] === dependant.id && !out.includes(dependant)) out.push(dependant);
  }
  return out;
}

export function resetCategory(vehicle: Vehicle, current: Selections, category: CategoryId): Selections {
  return { ...current, [category]: vehicle.defaults[category] };
}

export function resetAll(vehicle: Vehicle): Selections {
  return { ...vehicle.defaults };
}

export function isDefault(vehicle: Vehicle, sel: Selections, category?: CategoryId): boolean {
  const cats = category ? [category] : categoryIds(vehicle);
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
  for (const category of categoryIds(vehicle)) {
    const id = input[category];
    if (id === undefined) continue;
    const option = typeof id === 'string' ? getOption(vehicle, id) : undefined;
    if (option && option.category === category && option.available !== false) selections[category] = option.id;
    else dropped.push(category);
  }

  // A saved draft may predate today's rules: reset anything that breaks one, until stable.
  const reset = (category: CategoryId) => {
    selections[category] = vehicle.defaults[category];
    if (!dropped.includes(category)) dropped.push(category);
  };
  for (let changed = true; changed; ) {
    changed = false;
    for (const rule of vehicle.rules) {
      const option = getOption(vehicle, rule.optionId);
      if (!option || selections[option.category] !== option.id) continue;
      if (rule.kind === 'requires') {
        const required = getOption(vehicle, rule.requires);
        if (required && selections[required.category] !== required.id) {
          reset(option.category);
          changed = true;
        }
      } else {
        for (const id of rule.excludes) {
          const excluded = getOption(vehicle, id);
          if (excluded && selections[excluded.category] === excluded.id) {
            reset(excluded.category);
            changed = true;
          }
        }
      }
    }
  }
  return { selections, dropped };
}
