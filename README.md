# Car Configurator — MVP prototype

A live 3D, price-driven configurator for one vehicle (Nissan GT-R Nismo as design reference).
Layout follows the Figma design; behaviour follows `car-configurator-product-ux-architecture.md`.

```
npm install
npm run dev      # http://localhost:5173
npm test         # domain unit tests (pricing, configuration, compatibility)
npm run build
npm run optimize:model   # regenerate public/models/gtr-nismo.glb from assets-src/
```

## Structure

| Path | Responsibility |
| --- | --- |
| `src/domain/` | Pure business logic: types, catalogue lookups, **pricing engine**, **configuration engine** (validation, dependencies, resets, restore). No React/Three. |
| `src/data/gtrNismo.ts` | Vehicle catalogue (stand-in for the Product Data API). |
| `src/state/configStore.ts` | Zustand store — the single source of truth for selections; draft persisted to `localStorage` and sanitised on restore. |
| `src/viewer/` | 3D stage (React Three Fiber). Subscribes to selections only; never touches prices. |
| `src/ui/` | Header, tabs, option cards, sticky price bar, breakdown, dialogs, toasts. |

## Placeholder data — must be replaced

Every price/spec in `src/data/gtrNismo.ts` carries a `source`:

- `brief-example` — illustrative numbers from the brief (base $122,985; paint, two wheels, two mirrors).
- `prototype-placeholder` — **invented** to reach three options per category: *Forged Black* wheels (+$3,800) and *Gloss Black* mirrors (+$400).
  **All interior options and prices are invented**: Seats (Red Alcantara included, Black Alcantara +$900,
  Tan Leather +$1,800), Dashboard Trim (Charcoal included, Gloss Black +$500, Nismo Red +$700) and
  Steering Wheel (Black Alcantara included, Red Alcantara +$400, Black Leather +$300).
- `figma-placeholder` — Power figures (565 hp, 2.5 s, 205 mph) shown in Figma, unverified.

No compatibility rules exist yet (`rules: []`); the engine is tested against fixtures only.

## 3D model

`public/models/gtr-nismo.glb` — "Nissan GTR R35 Nismo" by DRIVER-FIRE
([Sketchfab](https://sketchfab.com/3d-models/nissan-gtr-r35-nismo-3ada6685647f46d99f53e3d41251d2d4)),
**CC BY 4.0**. Attribution is shown on the stage and must stay visible.

- The original download is kept in `assets-src/gtr-nismo.source.glb` (7.9 MB). `npm run optimize:model`
  produces the served `public/models/gtr-nismo.glb` (2.4 MB): spec/gloss → metal/rough materials
  (three.js no longer reads spec/gloss), WebP textures ≤1024px, meshopt-compressed geometry.
  Re-run it whenever the source model changes.
- The asset is merged by material, so bindings in `src/viewer/gtrModel.ts` work by material name:
  `nismo_gtr_paint` → paint, `nismo_gtr_rim` → rims (all four together). Side-mirror housings are
  part of the shared `nismo_gtr_paint_plastic` material, so they are split out at load time by a
  bounding region and bound to the mirror finish.
- Interior bindings: `generic_alcantara_red` → seat centre inserts; `nismo_gtr_sw_alcantara` →
  steering-wheel grip; `nismo_gtr_misc_skin` plus the front part of the shared
  `generic_alcantara_black` material (split by region, like the mirrors) → dashboard. Seat bolsters,
  door cards and the carbon seat shells keep the model's own materials.
- The Interior tab moves the camera inside the cabin (wider lens, drag to look around). Changing a
  seat option frames the seats; dashboard and steering options frame the cockpit.
- Wheel options change the **rim finish** only; the model has one wheel design, so all three options
  share its geometry.
- If the GLB fails to load, `ProceduralCar.tsx` (a primitive placeholder) is shown instead.

## Not done yet

- Backend price validation before quotation (no API exists) — required before any commercial use.
- Contact Dealer, vehicle browsing and "Back to virtual store" only show a "not connected" message.
- Real interior data (current options are placeholders); performance options (no data); interior
  lighting; summary screen; share link; undo.
- The placeholder car (shown only if the GLB fails) has no cabin, so interior choices are not visible there.
