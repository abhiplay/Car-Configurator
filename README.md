# Car Configurator — MVP prototype

A live 3D, price-driven configurator for one vehicle (Nissan GT-R Nismo as design reference).
Layout follows the Figma design; behaviour follows `car-configurator-product-ux-architecture.md`.

```
npm install
npm run dev      # http://localhost:5173
npm test         # domain unit tests (pricing, configuration, compatibility)
npm run build    # client build + prerendered HTML in dist/
npm run preview  # serve dist/ locally, as it will be hosted
npm run optimize:model   # regenerate public/models/gtr-nismo.glb from assets-src/
```

## Prerendering and free hosting

`npm run build` runs three steps:

1. `vite build` builds the browser app into `dist/`.
2. `vite build --ssr src/entry-server.tsx --outDir dist-ssr` builds a Node version of the app.
3. `node scripts/prerender.mjs` renders the default configuration to HTML and writes it into
   `dist/index.html`.

So the header, price bar, tabs and option cards are in the HTML itself and show before any
JavaScript runs (and search engines can read them). The 3D car is WebGL and can only render in the
browser, so the prerendered stage shows "Loading vehicle…" until the model loads. The browser then
renders fresh over the prerendered markup instead of hydrating it, because a returning visitor's
saved draft differs from the defaults (see `src/main.tsx`). Code that touches `window`,
`document` or WebGL must stay inside effects or behind a `typeof window` check, or step 3 fails.

The result is a static site with no server to run. To host it free on **Cloudflare Pages**
(unlimited bandwidth on the free plan):

1. Sign in at dash.cloudflare.com, then **Workers & Pages → Create → Pages → Connect to Git**.
2. Pick the `Car-Configurator` GitHub repository and the `main` branch.
3. Framework preset **None** (or Vite); build command `npm run build`; output directory `dist`.
   `.node-version` pins Node 22, which Vite 8 needs.
4. Deploy. Every push to `main` redeploys; pull requests get preview URLs.

`public/_headers` sets caching: hashed `/assets/*` for a year, `/models/*` for a day, the page
always re-checked. Netlify reads the same file; Vercel and GitHub Pages ignore it but work too
(output directory `dist`).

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
**CC BY 4.0**. Attribution is shown at the foot of the price breakdown and must stay there.

`public/models/star-rim.glb` — "Lowpoly Car Rim" by Serjogasan
([Sketchfab](https://sketchfab.com/3d-models/lowpoly-car-rim-076d1f622af7417d8bb5b5f654fa49ad)),
**CC BY 4.0**, credited at the foot of the price breakdown. Used for the **Star Alloy** wheel option:
`src/viewer/StarRims.tsx` hides the factory rims and fits one copy per wheel (scaled to the factory
rim's diameter, flush with its outer face, right-hand rims turned rather than mirrored). The spoke
lip ("White" material) takes the option's finish colour; the spokes ("Black") stay dark. The original
is in `assets-src/star-rim.source.glb` (0.9 MB → 0.15 MB served), produced with
`node scripts/optimize-model.mjs assets-src/star-rim.source.glb public/models/star-rim.glb`. If it
fails to load, the factory rims stay and a notice is shown. The placeholder car (no WebGL model) draws
an approximate five-spoke wheel instead.

- The original download is kept in `assets-src/gtr-nismo.source.glb` (7.9 MB). `npm run optimize:model`
  produces the served `public/models/gtr-nismo.glb` (2.4 MB): spec/gloss → metal/rough materials
  (three.js no longer reads spec/gloss), WebP textures ≤1024px, meshopt-compressed geometry.
  Re-run it whenever the source model changes.
- The asset is merged by material, so bindings in `src/viewer/gtrModel.ts` work by material name:
  `nismo_gtr_paint` → paint, `nismo_gtr_rim` → rims (all four together). Side-mirror housings are
  part of the shared `nismo_gtr_paint_plastic` material, so they are split out at load time by a
  bounding region and bound to the mirror finish.
- Interior bindings: `generic_alcantara_red` → seat centre inserts; `nismo_gtr_sw_alcantara` →
  steering-wheel grip; the front part of the shared `generic_alcantara_black` material (split by
  region, like the mirrors) → dashboard. Seat bolsters, door cards, the carbon seat shells and the
  windscreen wipers (`nismo_gtr_misc_skin`) keep the model's own materials.
- The Interior tab moves the camera inside the cabin (wider lens, drag to look around). Changing a
  seat option frames the seats; dashboard and steering options frame the cockpit.
- Lighting is a local photographic car studio (no HDR download): an overhead softbox, long strip
  lights at door height on both sides for the highlight lines along the panels, a warm key softbox and
  a cool rim strip, plus a hemisphere fill. A near-overhead key light casts the soft shadow, and a
  blurred footprint texture darkens the floor right under the car. Tone mapping is Khronos PBR
  Neutral, which keeps paint and the Nismo red true to their swatches. Post-processing (ambient
  occlusion, bloom) is not used, as it would need the `@react-three/postprocessing` package.
- On the Exterior tab, Wheels picks fly the camera to the front wheel and Side Mirrors picks to the
  door mirror. Switching tabs returns to the full car.
- On the Performance tab, every pick flies the camera to a close-up of that part (splitter, canards,
  wing, skirts, diffuser, exhaust, ride height, brakes; the bonnet for engine parts, which are not
  modelled). If the camera is already on that shot it swings out and back, so each pick visibly
  moves it. Shots live in `VIEWS` in `src/viewer/CameraRig.tsx`; each category names its `shot` in
  the vehicle data.
- Wheel options change the **rim finish** only; the model has one wheel design, so all three options
  share its geometry.
- If the GLB fails to load, `ProceduralCar.tsx` (a primitive placeholder) is shown instead. It does
  not model performance parts, so it reports every modification as "3D preview unavailable".

### Performance modifications in 3D

`src/viewer/modifications.ts` (`useModifications`, called from `GlbCar`). Factory parts are split out
of shared materials at load time by model-space regions (`GTR_MODEL.modRegions`, triangle centroids,
mm, Z up, front −Y), found with a connected-component analysis of the source asset. Procedural
geometry is built once per loaded car and only shown/hidden; a selection never reloads the model.

| Component | Factory geometry (material → region) | How each variant is shown |
| --- | --- | --- |
| Front splitter | `nismo_gtr_paint_carbon`, y < −1700 (whole carbon lower front bumper) | Extended: **procedural** thin carbon blade under the factory lip, following its plan curve, 45 mm further forward |
| Rear wing | carbon, y > 1700 & z > 950; centre stands split out (\|x\| < 320, z < 1140) | Ducktail: factory wing hidden + **procedural** carbon lip on the boot lid. GT: factory wing raised 70 mm, widened 6 %, stands stretched to meet it (factory-part transform, not new swan necks) |
| Side skirts | carbon, \|x\| > 840, \|y\| < 1100, z < 300 | Extended: factory skirts deepened 35 % from their top edge + **procedural** blade along the bottom |
| Rear diffuser | carbon, y > 1700 & z < 700 | Race: **procedural** deeper strakes between the exhausts (factory diffuser unchanged) |
| Canards | — | **Procedural** two carbon fins per front bumper corner |
| Body kit (track) | — | Shows the extended splitter, extended skirts and race diffuser looks together |
| Exhaust system | `nismo_gtr_misc`, 240 < \|x\| < 790, y > 2100, 260 < z < 435 (four tips, split inner/outer at \|x\| 640) | Each tip scaled about its own centre: sport ×1.08, performance ×1.16 (cross-section) |
| Exhaust tips | same tips | Material swap: burnt titanium (iridescent blue/gold metal), black ceramic (satin black) |
| Suspension | everything except rims, tyres, discs, calipers | Body group lowered 20 mm (sport) / 35 mm (coilovers); wheels and brakes stay put |
| Brake kit | `nismo_gtr_disc` (split per corner) + calipers | Big: disc + caliper scaled ×1.1 radially about each hub. Ceramic is unavailable |
| Calipers | `nismo_gtr_misc`, \|x\| > 680, z < 560, just ahead of each disc | Material swap to the option colour; factory = the model's own material |

- Engine modifications (ECU, turbo, cooling) are not modelled and are labelled "Not shown in 3D".
- All components were found in the supplied asset, so `missingComponents` is empty for the GLB; if a
  region ever matches no triangles, that component is reported there instead of faking a change.
- The procedural parts are deliberately simple placeholders in a dark carbon material, not
  manufacturer geometry; replace them with real part models when available.

### Photo mode (path tracing)

When the exterior view has been still for ~0.7 s, the scene is path traced in the browser with
[three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) (pinned to 0.0.28, the last
release with the WebGL tracer; later releases are WebGPU only). The image refines for about a minute
(300 samples) and the GPU then rests; any drag, zoom, camera move or option change returns to the
fast render at once. The **Photo** button next to fullscreen switches it off and shows progress.

- Offered only on mouse/trackpad screens ≥ 768 px wide, not in low-performance mode, and not in the
  interior (the closed cabin gets almost no studio light when traced). The library is loaded on demand.
- The first trace compiles a very large shader. On Windows (WebGL via ANGLE/Direct3D) that took
  ~60 s on an Intel Iris Xe, with the fast render shown meanwhile ("…" on the button), and then
  **froze the page for ~16 s** when the compile finished. So photo mode is **off by default on
  Direct3D** and opt-in via the button (its tooltip warns about the first-time wait); elsewhere it's
  on by default. Once compiled, the browser's shader cache makes later uses start immediately.
- Speed on that Iris Xe: ~4.5 samples/s, fully refined (300 samples) in ~70 s; rebuilding the traced
  scene after an option change pauses one frame (~0.7 s).
- The GLBs use quantized vertex data, which the tracer can't read; geometry is converted to floats the
  first time photo mode runs (`dequantize` in `PhotoMode.tsx`).
- Raster-only fakes (grid shader, shadow catcher, footprint, key/fill lights) are tagged
  `userData.rasterOnly` and left out of the trace; the tracer gets its own floor with the same red grid
  and a soft footprint decal (`userData.traceOnly`), and lighting comes from the studio environment.

## Not done yet

- Backend price validation before quotation (no API exists) — required before any commercial use.
- Contact Dealer, vehicle browsing and "Back to virtual store" only show a "not connected" message.
- Real interior and performance data (all modification names and prices are placeholders, except
  the four taken from the brief's example); real aftermarket 3D assets (variants are factory-part
  transforms or simple procedural shapes); engine modifications are not modelled in 3D; interior
  lighting; summary screen; share link; undo.
- The placeholder car (shown only if the GLB fails) has no cabin, so interior choices are not visible there.
