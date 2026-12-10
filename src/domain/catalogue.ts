import type { CategoryId, TabId, Vehicle, VehicleOption } from './types';

export function getOption(vehicle: Vehicle, optionId: string): VehicleOption | undefined {
  return vehicle.options.find((o) => o.id === optionId);
}

export function optionsFor(vehicle: Vehicle, category: CategoryId): VehicleOption[] {
  return vehicle.options.filter((o) => o.category === category);
}

export function categoriesFor(vehicle: Vehicle, tab: TabId) {
  return vehicle.categories.filter((c) => c.tab === tab);
}

export function tabOf(vehicle: Vehicle, category: CategoryId): TabId {
  const def = vehicle.categories.find((c) => c.id === category);
  if (!def) throw new Error(`Unknown category "${category}" for ${vehicle.id}`);
  return def.tab;
}
