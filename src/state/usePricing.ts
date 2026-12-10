import { useMemo } from 'react';
import { priceConfiguration } from '../domain/pricing';
import { useConfigStore } from './configStore';

/** Derived pricing for the current configuration — recalculated, never stored. */
export function usePricing() {
  const vehicle = useConfigStore((s) => s.vehicle);
  const selections = useConfigStore((s) => s.selections);
  return useMemo(() => priceConfiguration(vehicle, selections), [vehicle, selections]);
}
