# Birds

A local Three.js project for procedural birds, inspired by the [Forest generator](https://github.com/senthilnayagam/forest). The first catalog covers 37 familiar Tamil Nadu birds, including city birds, woodland birds, birds often seen in open sky, and wetland species. The models use stylized geometry with species-specific silhouettes, plumage and markings. See the [realism scorecard](REALISM.md) for per-species scores.

## Run locally

Requires Node 20.19+ in the 20.x line, or Node 22.12+, and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), or use the port Vite prints. Use `npm run build` for a static build and `npm run preview` to serve it locally.

## Use the scene

- **Habitat** follows a mixed or single-species flock of 1–48 birds. In Natural mode, ground birds walk or hop, aerial birds use species-specific flight paths, and wetland birds can hunt, wade or swim. Peafowl may display on the ground and fly to a branch at dusk. To direct the flock, choose Take flight or Land & perch.
- **Inspect bird** opens a close-up with perched and flying poses. Use the search and habitat filters to find species by name.
- **Export GLB** saves one bird at approximate real-world size with a looping wingbeat or perched idle animation. Export uses the inspector pose. From Habitat, export uses the flight pose. Import the GLB into Blender or another compatible 3D tool for shot layout.
- Drag to orbit. Scroll or pinch to zoom. Use the light control to switch between dawn, daylight and dusk.

Link directly to a close-up with `?view=bird&species=rose-ringed-parakeet`. The Habitat view enlarges the birds for visibility. Flock movement, perch choice and model proportions are designed for visual composition.

## Verify locally

Run `npm test` for model and GLB checks, 48-bird landing and takeoff scenarios, and representative behavior tests.

## Extend the catalog

- [`src/species.js`](src/species.js) contains species IDs, sizes, plumage, habitat and perch preferences.
- [`src/bird.js`](src/bird.js) builds the model, folded and extended wings, feathers, legs and articulated parts.
- [`src/flock.js`](src/flock.js) drives flight, approach, landing, perching and takeoff.
- [`src/world.js`](src/world.js) builds the habitat and returns perch locations.

Regional reference: [Tamil Nadu Forest Department, Synchronized Bird Estimate 2025](https://www.forests.tn.gov.in/frontend/gos/TAMIL_NADU_SYNCHRONISED_BIRD_ESTIMATE_2025_-_TERRESTRIAL_BIRDS0.pdf#page=14).
