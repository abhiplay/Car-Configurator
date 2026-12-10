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

  sections: [
    { id: 'aero', tab: 'performance', label: 'Aerodynamics' },
    { id: 'exhaust', tab: 'performance', label: 'Exhaust System' },
    { id: 'chassis', tab: 'performance', label: 'Suspension & Brakes' },
    { id: 'engine', tab: 'performance', label: 'Engine Upgrades' },
  ],

  categories: [
    { id: 'paint', tab: 'exterior', label: 'Paint' },
    { id: 'wheels', tab: 'exterior', label: 'Wheels' },
    { id: 'mirrors', tab: 'exterior', label: 'Side Mirrors' },
    { id: 'seats', tab: 'interior', label: 'Seats' },
    { id: 'dashboard', tab: 'interior', label: 'Dashboard Trim' },
    { id: 'steering', tab: 'interior', label: 'Steering Wheel' },
    // Performance — each category is one mutually exclusive modification group.
    { id: 'splitter', tab: 'performance', section: 'aero', label: 'Front Splitter', location: 'front', shot: 'splitter' },
    { id: 'wing', tab: 'performance', section: 'aero', label: 'Rear Spoiler / Wing', location: 'rear', shot: 'wing' },
    { id: 'skirts', tab: 'performance', section: 'aero', label: 'Side Skirts', location: 'side', shot: 'skirts' },
    { id: 'diffuser', tab: 'performance', section: 'aero', label: 'Rear Diffuser', location: 'rear', shot: 'diffuser' },
    { id: 'canards', tab: 'performance', section: 'aero', label: 'Canards', location: 'front', shot: 'canards' },
    { id: 'bodykit', tab: 'performance', section: 'aero', label: 'Complete Body Kit', location: 'front', shot: 'bodykit' },
    { id: 'exhaust', tab: 'performance', section: 'exhaust', label: 'Exhaust System', location: 'rear', shot: 'exhaust' },
    { id: 'exhaust-tips', tab: 'performance', section: 'exhaust', label: 'Exhaust Tips', location: 'rear', shot: 'exhaust' },
    { id: 'suspension', tab: 'performance', section: 'chassis', label: 'Suspension', location: 'side', shot: 'suspension' },
    { id: 'brakes', tab: 'performance', section: 'chassis', label: 'Brake Kit', location: 'wheel', shot: 'brakes' },
    { id: 'calipers', tab: 'performance', section: 'chassis', label: 'Brake Calipers', location: 'wheel', shot: 'brakes' },
    { id: 'ecu', tab: 'performance', section: 'engine', label: 'ECU Tuning', location: 'hidden', shot: 'engine' },
    { id: 'turbo', tab: 'performance', section: 'engine', label: 'Turbochargers', location: 'hidden', shot: 'engine' },
    { id: 'cooling', tab: 'performance', section: 'engine', label: 'Cooling', location: 'hidden', shot: 'engine' },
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
    {
      id: 'wheels-star-alloy',
      category: 'wheels',
      name: 'Star Alloy',
      description: 'Five black star spokes inside a silver lip.',
      price: 3_200,
      priceSource: 'prototype-placeholder',
      visual: { kind: 'wheel', style: 'star', rimColor: '#c9ccd1', metalness: 0.9, roughness: 0.3 },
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

    // Performance modifications — prices are prototype placeholders unless sourced from the
    // brief's worked example (ducktail $1,500, GT wing $2,000, skirts $900, sport exhaust $2,000).
    // 3D variants are built from the factory parts or simple procedural geometry (see README).
    {
      id: 'splitter-factory',
      category: 'splitter',
      name: 'Factory Splitter',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'front-splitter',
        variant: 'factory'
      },
      description: 'Carbon lip fitted to the Nismo front bumper.'
    },
    {
      id: 'splitter-extended',
      category: 'splitter',
      name: 'Extended Carbon Splitter',
      price: 1_100,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'front-splitter',
        variant: 'extended'
      },
      description: 'Deeper, wider lip for more front downforce.'
    },
    {
      id: 'wing-factory',
      category: 'wing',
      name: 'Factory Nismo Wing',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'rear-wing',
        variant: 'factory'
      },
      description: 'The standard carbon rear wing.'
    },
    {
      id: 'wing-ducktail',
      category: 'wing',
      name: 'Ducktail Spoiler',
      price: 1_500,
      priceSource: 'brief-example',
      visual: {
        kind: 'mod',
        component: 'rear-wing',
        variant: 'ducktail'
      },
      description: 'Low-profile lip spoiler in place of the wing.'
    },
    {
      id: 'wing-gt',
      category: 'wing',
      name: 'Raised GT Wing',
      price: 2_000,
      priceSource: 'brief-example',
      visual: {
        kind: 'mod',
        component: 'rear-wing',
        variant: 'gt'
      },
      description: 'Higher, wider wing on taller mounts.'
    },
    {
      id: 'skirts-factory',
      category: 'skirts',
      name: 'Factory Side Skirts',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'side-skirts',
        variant: 'factory'
      },
      description: 'Standard Nismo carbon skirts.'
    },
    {
      id: 'skirts-extended',
      category: 'skirts',
      name: 'Extended Side Skirts',
      price: 900,
      priceSource: 'brief-example',
      visual: {
        kind: 'mod',
        component: 'side-skirts',
        variant: 'extended'
      },
      description: 'Lower blades that seal airflow under the car.'
    },
    {
      id: 'diffuser-factory',
      category: 'diffuser',
      name: 'Factory Diffuser',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'rear-diffuser',
        variant: 'factory'
      },
      description: 'Standard Nismo rear diffuser.'
    },
    {
      id: 'diffuser-race',
      category: 'diffuser',
      name: 'Race Diffuser',
      price: 1_400,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'rear-diffuser',
        variant: 'race'
      },
      description: 'Larger diffuser with taller strakes.'
    },
    {
      id: 'canards-none',
      category: 'canards',
      name: 'No Canards',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'canards',
        variant: 'none'
      },
      description: 'Clean front bumper corners.'
    },
    {
      id: 'canards-carbon',
      category: 'canards',
      name: 'Carbon Canards',
      price: 600,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'canards',
        variant: 'carbon'
      },
      description: 'Dive planes on the front bumper corners.'
    },
    {
      id: 'bodykit-none',
      category: 'bodykit',
      name: 'No Body Kit',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'body-kit',
        variant: 'none'
      },
      description: 'Choose aero parts individually.'
    },
    {
      id: 'bodykit-track',
      category: 'bodykit',
      name: 'Nismo Track Kit',
      price: 5_200,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'body-kit',
        variant: 'track'
      },
      description: 'Matched splitter, skirts and diffuser as one package.'
    },
    {
      id: 'exhaust-standard',
      category: 'exhaust',
      name: 'Standard Exhaust',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'exhaust-system',
        variant: 'standard'
      },
      description: 'Factory titanium system.'
    },
    {
      id: 'exhaust-sport',
      category: 'exhaust',
      name: 'Sport Exhaust',
      price: 2_000,
      priceSource: 'brief-example',
      visual: {
        kind: 'mod',
        component: 'exhaust-system',
        variant: 'sport'
      },
      description: 'Freer-flowing system with larger outlets.'
    },
    {
      id: 'exhaust-performance',
      category: 'exhaust',
      name: 'Titanium Performance Exhaust',
      price: 4_200,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'exhaust-system',
        variant: 'performance'
      },
      description: 'Full race system with the largest outlets.'
    },
    {
      id: 'tips-standard',
      category: 'exhaust-tips',
      name: 'Standard Tips',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'exhaust-tips',
        variant: 'standard'
      },
      description: 'Polished factory tips.'
    },
    {
      id: 'tips-burnt',
      category: 'exhaust-tips',
      name: 'Burnt Titanium Tips',
      price: 450,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'exhaust-tips',
        variant: 'burnt-titanium'
      },
      description: 'Heat-blued titanium finish.'
    },
    {
      id: 'tips-black',
      category: 'exhaust-tips',
      name: 'Black Ceramic Tips',
      price: 350,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'exhaust-tips',
        variant: 'black-ceramic'
      },
      description: 'Satin black ceramic coating.'
    },
    {
      id: 'suspension-standard',
      category: 'suspension',
      name: 'Standard Suspension',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'suspension',
        variant: 'standard'
      },
      description: 'Factory ride height and damping.'
    },
    {
      id: 'suspension-sport',
      category: 'suspension',
      name: 'Sport Springs',
      price: 1_300,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'suspension',
        variant: 'sport'
      },
      description: 'Lowers the car by about 20 mm.'
    },
    {
      id: 'suspension-coilovers',
      category: 'suspension',
      name: 'Adjustable Coilovers',
      price: 3_600,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'suspension',
        variant: 'coilovers'
      },
      description: 'Height-adjustable; shown 35 mm lower.'
    },
    {
      id: 'brakes-standard',
      category: 'brakes',
      name: 'Standard Brakes',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'brake-kit',
        variant: 'standard'
      },
      description: 'Factory discs and calipers.'
    },
    {
      id: 'brakes-bbk',
      category: 'brakes',
      name: 'Big Brake Kit',
      price: 5_800,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'brake-kit',
        variant: 'big'
      },
      description: 'Larger discs with six-piston calipers.'
    },
    {
      id: 'brakes-ceramic',
      category: 'brakes',
      name: 'Carbon-Ceramic Brakes',
      price: 9_500,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'brake-kit',
        variant: 'ceramic'
      },
      description: 'Not yet available for this vehicle.',
      available: false
    },
    {
      id: 'calipers-factory',
      category: 'calipers',
      name: 'Factory Calipers',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'calipers',
        variant: 'factory'
      },
      description: 'Standard caliper finish.'
    },
    {
      id: 'calipers-red',
      category: 'calipers',
      name: 'Red Calipers',
      price: 700,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'calipers',
        variant: 'red',
        color: '#b3121b'
      },
      description: 'Gloss red powder coat.'
    },
    {
      id: 'calipers-yellow',
      category: 'calipers',
      name: 'Yellow Calipers',
      price: 700,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'calipers',
        variant: 'yellow',
        color: '#e0b414'
      },
      description: 'Gloss yellow powder coat.'
    },
    {
      id: 'ecu-standard',
      category: 'ecu',
      name: 'Standard ECU',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'ecu',
        variant: null
      },
      description: 'Factory engine calibration.'
    },
    {
      id: 'ecu-stage1',
      category: 'ecu',
      name: 'Stage 1 ECU Tune',
      price: 1_500,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'ecu',
        variant: null
      },
      description: 'Revised fuel, ignition and boost maps.'
    },
    {
      id: 'turbo-standard',
      category: 'turbo',
      name: 'Standard Turbos',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'turbo',
        variant: null
      },
      description: 'Factory twin turbochargers.'
    },
    {
      id: 'turbo-upgraded',
      category: 'turbo',
      name: 'Upgraded Turbos',
      price: 7_500,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'turbo',
        variant: null
      },
      description: 'Larger twin turbos. Needs a tune and uprated cooling.'
    },
    {
      id: 'cooling-standard',
      category: 'cooling',
      name: 'Standard Cooling',
      price: 0,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'cooling',
        variant: null
      },
      description: 'Factory intercoolers and radiator.'
    },
    {
      id: 'cooling-uprated',
      category: 'cooling',
      name: 'Uprated Intercooler & Radiator',
      price: 2_400,
      priceSource: 'prototype-placeholder',
      visual: {
        kind: 'mod',
        component: 'cooling',
        variant: null
      },
      description: 'Larger cores for sustained track use.'
    },
  ],

  defaults: {
    paint: 'paint-standard-white',
    wheels: 'wheels-standard-alloy',
    mirrors: 'mirrors-standard',
    seats: 'seats-red-alcantara',
    dashboard: 'dashboard-charcoal',
    steering: 'steering-black-alcantara',
    splitter: 'splitter-factory',
    wing: 'wing-factory',
    skirts: 'skirts-factory',
    diffuser: 'diffuser-factory',
    canards: 'canards-none',
    bodykit: 'bodykit-none',
    exhaust: 'exhaust-standard',
    'exhaust-tips': 'tips-standard',
    suspension: 'suspension-standard',
    brakes: 'brakes-standard',
    calipers: 'calipers-factory',
    ecu: 'ecu-standard',
    turbo: 'turbo-standard',
    cooling: 'cooling-standard',
  },

  specs: [
    { id: 'max-power', label: 'Max. power', value: '565 hp', source: 'figma-placeholder' },
    { id: 'zero-sixty', label: '0–60 mph', value: '2.5 s', source: 'figma-placeholder' },
    { id: 'top-speed', label: 'Top track speed', value: '205 mph', source: 'figma-placeholder' },
  ],

  // No real compatibility rules have been supplied yet. Do not invent any.
  rules: [
    {
      kind: 'excludes',
      optionId: 'bodykit-track',
      excludes: ['splitter-extended', 'skirts-extended', 'diffuser-race'],
      reason:
        'The Nismo Track Kit includes its own splitter, side skirts and diffuser. Set those parts back to factory to fit the kit.',
    },
    {
      kind: 'requires',
      optionId: 'turbo-upgraded',
      requires: 'ecu-stage1',
      reason: 'Upgraded turbos need the Stage 1 ECU tune to run the extra boost.',
    },
    {
      kind: 'requires',
      optionId: 'turbo-upgraded',
      requires: 'cooling-uprated',
      reason: 'Upgraded turbos need the uprated intercooler and radiator.',
    },
    {
      kind: 'requires',
      optionId: 'exhaust-performance',
      requires: 'ecu-stage1',
      reason: 'The titanium performance exhaust needs the Stage 1 ECU tune.',
    },
  ],
};
