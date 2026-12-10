import { getOption, optionsFor } from '../domain/catalogue';
import { isDefault } from '../domain/configuration';
import { formatOptionPrice } from '../domain/pricing';
import type { CategoryId, VehicleOption } from '../domain/types';
import { useConfigStore } from '../state/configStore';

/** Options, current selection and actions for one category — shared by the option cards. */
export function useCategory(category: CategoryId) {
  const vehicle = useConfigStore((s) => s.vehicle);
  const selectedId = useConfigStore((s) => s.selections[category]);
  const select = useConfigStore((s) => s.select);
  const selections = useConfigStore((s) => s.selections);
  return {
    vehicle,
    options: optionsFor(vehicle, category),
    selected: getOption(vehicle, selectedId),
    selectedId,
    select: (id: string) => select(category, id),
    selections,
    isDefault: isDefault(vehicle, selections, category),
    price: (o: VehicleOption) => formatOptionPrice(o.price, vehicle.currency),
  };
}
