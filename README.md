# Birds

[Open the Birds demo](https://senthilnayagam.github.io/birds/)

A local Three.js project for procedural birds, inspired by the [Forest generator](https://github.com/senthilnayagam/forest). The catalog covers 61 birds across seven continents, starting with 37 familiar Tamil Nadu birds. The continent label is the bird’s featured region in the catalog. The models use stylized geometry with species-specific silhouettes, plumage and markings. See the [realism scorecard](REALISM.md) for ratings from the original Tamil Nadu catalog review.

## Run locally

Requires Node 20.19+ in the 20.x line, or Node 22.12+, and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), or use the port Vite prints. Use `npm run build` for a static build and `npm run preview` to serve it locally.

## Use the scene

- **Habitat** follows a mixed or single-species flock of 1–48 birds. In Natural mode, ground birds walk or hop, aerial birds use species-specific flight paths, and wetland birds can hunt, wade or swim. Peafowl may display on the ground and fly to a branch at dusk. To direct the flock, choose Take flight or Land & perch.
- **Inspect bird** opens a close-up with perched and flying poses. Use search, continent, and habitat filters to find species. **Selected region** uses the inspected bird’s featured continent for the mixed flock. **Worldwide mix** interleaves species from all seven continents.
- **Export GLB** saves one bird at approximate real-world size with a looping wingbeat or perched idle animation. Export uses the inspector pose. From Habitat, export uses the flight pose. Import the GLB into Blender or another compatible 3D tool for shot layout.
- **Export video** records the live scene from Habitat or Inspect bird, without the title and buttons. Choose a shape (1080p landscape, portrait or square, or the current view) and a length, then orbit and zoom while it records. Turn sound on first to include the bird calls. The file is MP4 where the browser supports it and WebM elsewhere. Keep the page visible until it finishes.
- **Sound off / Sound on** toggles the synthesized calls for all 61 species. Habitat plays occasional calls from the flock, with stereo position and distance based on the camera. Inspect bird plays the selected bird. Sound starts off and needs no downloads.
- Drag to orbit. Scroll or pinch to zoom. Use the light control to switch between dawn, daylight and dusk.

Link directly to a close-up with `?view=bird&species=rose-ringed-parakeet`. The Habitat view enlarges the birds for visibility by default. Enable **Life-size flock** in **Rendering settings** to use approximate catalog scale. See the [rendering guide](RENDERING.md) for quality settings, effects, limitations and asset credits. Flock movement, perch choice and model proportions are designed for visual composition. All continents use the shared habitat scene.

### Flight pace and leg posture

Species cruise speeds are set in [`src/species.js`](src/species.js) in scene units per second. For example, the Yellow-billed Babbler cruises at 3.0, the Black Kite at 4.7, the Rock Pigeon at 8.0, and the Asian Palm Swift at 9.6. These values are tuned for scene composition. Approach and takeoff have separate timings.

Most birds fold their legs into their belly feathers during flight. Long-legged birds such as flamingos, herons, and storks trail their legs behind. The wingbeat GLB exports use the cruise posture.

Wings bend at the wrist: they fold on the upstroke and spread on the downstroke. The `beats` table in [`src/bird.js`](src/bird.js) sets the stroke for each body type. In the habitat, small songbirds flap in bursts and close their wings between them, raptors alternate flapping with gliding, and all birds tilt back to brake before touching down.

## Verify locally

Run `npm test` for model and GLB checks, 48-bird landing and takeoff scenarios, commands during excursions, audio interruption recovery, and inspection framing across desktop and mobile aspect ratios.

## Extend the catalog

- [`src/species.js`](src/species.js) contains species IDs, sizes, plumage, habitat and perch preferences.
- [`src/bird.js`](src/bird.js) builds the model, folded and extended wings, legs and articulated parts.
- [`src/species-traits.js`](src/species-traits.js) sets each species' proportions, posture and markings on top of its body type.
- [`src/world.js`](src/world.js) lays out the habitat, its perches and the three light settings. [`src/scenery.js`](src/scenery.js) builds the trees, plants, stone and terrain textures.
- [`src/video.js`](src/video.js) records the canvas to a video file.
- [`src/plumage.js`](src/plumage.js) builds the body surfaces, individual feathers, feather textures and shared materials.
- [`src/bill.js`](src/bill.js) and [`src/bird-calls.js`](src/bird-calls.js) need an entry for every species.
- [`src/flock.js`](src/flock.js) drives flight, approach, landing, perching and takeoff.

Regional reference: [Tamil Nadu Forest Department, Synchronized Bird Estimate 2025](https://www.forests.tn.gov.in/frontend/gos/TAMIL_NADU_SYNCHRONISED_BIRD_ESTIMATE_2025_-_TERRESTRIAL_BIRDS0.pdf#page=14).
