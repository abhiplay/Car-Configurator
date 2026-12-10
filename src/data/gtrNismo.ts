import type { Vehicle } from '../domain/types';

/**
 * Prototype catalogue for the single MVP vehicle.
 *
 * NOT manufacturer data. Every price and spec carries a `source`:
 *  - brief-example         — illustrative numbers from the product brief
 *  - figma-placeholder     — shown in the Figma design, unverified
 *  - prototype-placeholder — invented to complete the "3 options per category" milestone
 *
 * In production this object comes from the Product Data / API layer and the
 * backend is authoritative for every price.
 */
export const gtrNismo: Vehicle = {
  id: 'nissan-gt-r-nismo',
  name: 'Nissan GT-R Nismo',
  segment: 'Super Sports',
  variantId: 'gt-r-nismo-standard',
  currency: 'USD',
  basePrice: 122_985,
  basePriceSource: 'brief-example',

  tabs: [
    { id: 'exterior', label: 'Exterior' },
    { id: 'interior', label: 'Interior' },
    { id: 'performance', label: 'Performance' },
  ],

  categories: [
    { id: 'paint', tab: 'exterior', label: 'Paint' },
    { id: 'wheels', tab: 'exterior', label: 'Wheels' },
    { id: 'mirrors', tab: 'exterior', label: 'Side Mirrors' },
    { id: 'seats', tab: 'interior', label: 'Seats' },
    { id: 'dashboard', tab: 'interior', label: 'Dashboard Trim' },
    { id: 'steering', tab: 'interior', label: 'Steering Wheel' },
  ],

  options: [
    // Paint
    {
      id: 'paint-standard-white',
      category: 'paint',
      group: 'Standard',
      name: 'Standard White',
      price: 0,
      priceSource: 'brief-example',
      visual: { kind: 'paint', color: '#dededb', finish: 'solid' },
    },
    {
      id: 'paint-metallic-blue',
      category: 'paint',
      group: 'Metallic',
      name: 'Metallic Blue',
      price: 1_200,
      priceSource: 'brief-example',
      visual: { kind: 'paint', color: '#1f3f78', finish: 'metallic' },
    },
    {
      id: 'paint-metallic-red',
      category: 'paint',
      group: 'Metallic',
      name: 'Metallic Red',
      price: 1_500,
      priceSource: 'brief-example',
      visual: { kind: 'paint', color: '#a3121b', finish: 'metallic' },
    },

    // Wheels
    {
      id: 'wheels-standard-alloy',
      category: 'wheels',
      name: 'Standard Alloy',
      price: 0,
      priceSource: 'brief-example',
      visual: { kind: 'wheel', style: 'six-spoke', rimColor: '#5b5e63', metalness: 0.85, roughness: 0.35 },
    },
    {
      id: 'wheels-premium-alloy',
      category: 'wheels',
      name: 'Premium Alloy',
      price: 2_500,
      priceSource: 'brief-example',
      visual: { kind: 'wheel', style: 'six-spoke', rimColor: '#d8dadd', metalness: 1, roughness: 0.15 },
    },
    {
      id: 'wheels-forged-black',
      category: 'wheels',
      name: 'Forged Black',
      price: 3_800,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'wheel', style: 'six-spoke', rimColor: '#151617', metalness: 0.5, roughness: 0.45 },
    },

    // Side mirrors
    {
      id: 'mirrors-standard',
      category: 'mirrors',
      name: 'Body Colour',
      price: 0,
      priceSource: 'brief-example',
      visual: { kind: 'mirror', finish: 'body-colour' },
    },
    {
      id: 'mirrors-carbon-fibre',
      category: 'mirrors',
      name: 'Carbon Fibre',
      price: 800,
      priceSource: 'brief-example',
      visual: { kind: 'mirror', finish: 'carbon-fibre' },
    },
    {
      id: 'mirrors-gloss-black',
      category: 'mirrors',
      name: 'Gloss Black',
      price: 400,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'mirror', finish: 'gloss-black' },
    },

    // Interior — all names and prices are prototype placeholders (none supplied in the brief).
    // Seats: centre inserts and accent panels of both front seats.
    {
      id: 'seats-red-alcantara',
      category: 'seats',
      name: 'Red Alcantara',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#8e1418', surface: 'alcantara' },
    },
    {
      id: 'seats-black-alcantara',
      category: 'seats',
      name: 'Black Alcantara',
      price: 900,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#1c1c1e', surface: 'alcantara' },
    },
    {
      id: 'seats-tan-leather',
      category: 'seats',
      name: 'Tan Leather',
      price: 1_800,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#9a6436', surface: 'leather' },
    },

    // Dashboard trim: upper dashboard panel.
    {
      id: 'dashboard-charcoal',
      category: 'dashboard',
      name: 'Charcoal',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#3a3b3e', surface: 'satin' },
    },
    {
      id: 'dashboard-gloss-black',
      category: 'dashboard',
      name: 'Gloss Black',
      price: 500,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#0d0d0e', surface: 'gloss' },
    },
    {
      id: 'dashboard-nismo-red',
      category: 'dashboard',
      name: 'Nismo Red',
      price: 700,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#9c1219', surface: 'satin' },
    },

    // Steering wheel: rim grip.
    {
      id: 'steering-black-alcantara',
      category: 'steering',
      name: 'Black Alcantara',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#1f1f21', surface: 'alcantara' },
    },
    {
      id: 'steering-red-alcantara',
      category: 'steering',
      name: 'Red Alcantara',
      price: 400,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#8e1418', surface: 'alcantara' },
    },
    {
      id: 'steering-black-leather',
      category: 'steering',
      name: 'Black Leather',
      price: 300,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'interior', color: '#161618', surface: 'leather' },
    },
  ],

  defaults: {
    paint: 'paint-standard-white',
    wheels: 'wheels-standard-alloy',
    mirrors: 'mirrors-standard',
    seats: 'seats-red-alcantara',
    dashboard: 'dashboard-charcoal',
    steering: 'steering-black-alcantara',
  },

  specs: [
    { id: 'max-power', label: 'Max. power', value: '565 hp', source: 'figma-placeholder' },
    { id: 'zero-sixty', label: '0–60 mph', value: '2.5 s', source: 'figma-placeholder' },
    { id: 'top-speed', label: 'Top track speed', value: '205 mph', source: 'figma-placeholder' },
  ],

  // No real compatibility rules have been supplied yet. Do not invent any.
  rules: [],
};
