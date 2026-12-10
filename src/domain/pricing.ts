import { categoryDef, categoryIds, getOption, tabOf } from './catalogue';
import type { CategoryId, SectionId, Selections, TabId, Vehicle } from './types';

export interface PriceLine {
  category: CategoryId;
  tab: TabId;
  section?: SectionId;
  optionId: string;
  name: string;
  price: number;
}

export interface PriceBreakdown {
  currency: string;
  basePrice: number;
  lines: PriceLine[];
  tabSubtotals: Record<TabId, number>;
  upgradeTotal: number;
  /** Taxes and fees are only included when real pricing rules supply them. None exist yet. */
  fees: { label: string; amount: number }[];
  total: number;
}

/**
 * Pure pricing engine: Total = Base + Σ selected option prices (+ supplied fees).
 * The total is always derived from selections — never stored.
 * Client-side only for responsiveness; the backend must revalidate before any quote.
 */
export function priceConfiguration(vehicle: Vehicle, selections: Selections): PriceBreakdown {
  const lines: PriceLine[] = categoryIds(vehicle).map((category) => {
    const option = getOption(vehicle, selections[category]);
    if (!option || option.category !== category) {
      throw new Error(`Selection "${selections[category]}" is not a valid ${category} option`);
    }
    return {
      category,
      tab: tabOf(vehicle, category),
      section: categoryDef(vehicle, category)?.section,
      optionId: option.id,
      name: option.name,
      price: option.price,
    };
  });

  const tabSubtotals: Record<TabId, number> = { exterior: 0, interior: 0, performance: 0 };
  for (const line of lines) tabSubtotals[line.tab] += line.price;

  const upgradeTotal = lines.reduce((sum, l) => sum + l.price, 0);
  const fees: PriceBreakdown['fees'] = [];
  const feeTotal = fees.reduce((s, f) => s + f.amount, 0);

  return {
    currency: vehicle.currency,
    basePrice: vehicle.basePrice,
    lines,
    tabSubtotals,
    upgradeTotal,
    fees,
    total: vehicle.basePrice + upgradeTotal + feeTotal,
  };
}

export function formatPrice(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** "Included" for zero-cost options, otherwise "+$1,200" — always marked as additional. */
export function formatOptionPrice(amount: number, currency: string): string {
  return amount === 0 ? 'Included' : `+${formatPrice(amount, currency)}`;
}
