/**
 * Core domain types. Nothing in here knows about React, Three.js or the DOM.
 */

/** Where a number or fact came from — so placeholder data is never mistaken for real data. */
export type DataSource =
  | 'brief-example' // illustrative value given in the product brief
  | 'figma-placeholder' // value shown in the Figma design, not verified
  | 'prototype-placeholder'; // invented for the prototype to fill a gap; must be replaced

export type TabId = 'exterior' | 'interior' | 'performance';

/** Priced, selectable categories. */
export type CategoryId = 'paint' | 'wheels' | 'mirrors' | 'seats' | 'dashboard' | 'steering';

export const CATEGORY_IDS: readonly CategoryId[] = ['paint', 'wheels', 'mirrors', 'seats', 'dashboard', 'steering'];

export type Selections = Record<CategoryId, string>;

export type PaintFinish = 'solid' | 'metallic';
export type WheelStyle = 'five-spoke' | 'ten-spoke' | 'six-spoke';
export type MirrorFinish = 'body-colour' | 'carbon-fibre' | 'gloss-black';
export type InteriorSurface = 'alcantara' | 'leather' | 'gloss' | 'satin';

export type OptionVisual =
  | { kind: 'paint'; color: string; finish: PaintFinish }
  | { kind: 'wheel'; style: WheelStyle; rimColor: string; metalness: number; roughness: number }
  | { kind: 'mirror'; finish: MirrorFinish }
  /** Interior surfaces (seats, dashboard, steering wheel): a colour plus a surface type. */
  | { kind: 'interior'; color: string; surface: InteriorSurface };

export interface VehicleOption {
  id: string;
  category: CategoryId;
  name: string;
  /** Optional sub-grouping inside a card, e.g. "Standard" / "Metallic" paint. */
  group?: string;
  /** Additional cost over the base price, in whole currency units. 0 = Included. */
  price: number;
  priceSource: DataSource;
  visual: OptionVisual;
  description?: string;
}

export interface CategoryDef {
  id: CategoryId;
  tab: TabId;
  label: string;
}

export interface TabDef {
  id: TabId;
  label: string;
}

export interface Spec {
  id: string;
  label: string;
  value: string;
  source: DataSource;
}

export type CompatibilityRule =
  | {
      kind: 'excludes';
      optionId: string;
      excludes: string[];
      reason: string;
    }
  | {
      kind: 'requires';
      optionId: string;
      requires: string;
      reason: string;
    };

export interface Vehicle {
  id: string;
  name: string;
  segment: string;
  variantId: string;
  currency: string;
  basePrice: number;
  basePriceSource: DataSource;
  tabs: TabDef[];
  categories: CategoryDef[];
  options: VehicleOption[];
  defaults: Selections;
  specs: Spec[];
  rules: CompatibilityRule[];
}
