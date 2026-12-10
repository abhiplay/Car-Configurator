/**
 * Core domain types. Nothing in here knows about React, Three.js or the DOM.
 */

/** Where a number or fact came from — so placeholder data is never mistaken for real data. */
export type DataSource =
  | 'brief-example' // illustrative value given in the product brief
  | 'figma-placeholder' // value shown in the Figma design, not verified
  | 'prototype-placeholder'; // invented for the prototype to fill a gap; must be replaced

export type TabId = 'exterior' | 'interior' | 'performance';

/**
 * A priced, mutually exclusive option group (exactly one option is selected per category).
 * Categories are defined by the vehicle data, so new ones need no code changes.
 */
export type CategoryId = string;

/** A navigational grouping of categories inside a tab, e.g. "Aerodynamics" in Performance. */
export type SectionId = string;

export type Selections = Record<CategoryId, string>;

export type PaintFinish = 'solid' | 'metallic';
/** 'star' is a separate rim model (public/models/star-rim.glb); the others are the factory rim recoloured. */
export type WheelStyle = 'five-spoke' | 'ten-spoke' | 'six-spoke' | 'star';
export type MirrorFinish = 'body-colour' | 'carbon-fibre' | 'gloss-black';
export type InteriorSurface = 'alcantara' | 'leather' | 'gloss' | 'satin';

/** Vehicle components that performance modifications act on. */
export type ModComponent =
  | 'front-splitter'
  | 'rear-wing'
  | 'side-skirts'
  | 'rear-diffuser'
  | 'canards'
  | 'body-kit'
  | 'exhaust-system'
  | 'exhaust-tips'
  | 'suspension'
  | 'brake-kit'
  | 'calipers'
  | 'ecu'
  | 'turbo'
  | 'cooling';

/** Where a part sits on the car — lets the viewer frame what changed. */
export type PartLocation = 'front' | 'rear' | 'side' | 'wheel' | 'hidden';

/** A close-up camera shot of one modification area, flown to whenever an option in that group is picked. */
export type PartShot =
  | 'splitter'
  | 'canards'
  | 'bodykit'
  | 'wing'
  | 'skirts'
  | 'diffuser'
  | 'exhaust'
  | 'suspension'
  | 'brakes'
  | 'engine';

export type OptionVisual =
  | { kind: 'paint'; color: string; finish: PaintFinish }
  | { kind: 'wheel'; style: WheelStyle; rimColor: string; metalness: number; roughness: number }
  | { kind: 'mirror'; finish: MirrorFinish }
  /** Interior surfaces (seats, dashboard, steering wheel): a colour plus a surface type. */
  | { kind: 'interior'; color: string; surface: InteriorSurface }
  /**
   * A performance modification. `variant` names how the viewer shows it;
   * null means the change is not represented in the 3D model (e.g. engine internals).
   */
  | { kind: 'mod'; component: ModComponent; variant: string | null; color?: string };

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
  /** false = listed but not orderable (e.g. not yet released). Defaults to available. */
  available?: boolean;
}

export interface CategoryDef {
  id: CategoryId;
  tab: TabId;
  label: string;
  /** Section inside the tab (Performance uses sections; Exterior/Interior do not). */
  section?: SectionId;
  location?: PartLocation;
  /** Close-up framing for this group's part (Performance). Falls back to `location`. */
  shot?: PartShot;
}

export interface SectionDef {
  id: SectionId;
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
  sections: SectionDef[];
  categories: CategoryDef[];
  options: VehicleOption[];
  defaults: Selections;
  specs: Spec[];
  rules: CompatibilityRule[];
}
