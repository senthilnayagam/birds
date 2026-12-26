# Rendering guide

Use **Inspect bird** for the highest geometry detail. Drag to orbit, scroll to zoom and select **In flight** to see the articulated wings. Open **Rendering settings** below the light selector. Both views share HDR lighting, shadows, ACES and exposure. Forest portrait affects the inspector. Haze, wind, pollen, bird scale and water controls affect the habitat.

**Adaptive** adjusts resolution separately for the two views. It drops resolution after sustained performance below 52 FPS and recovers more slowly above 58 FPS. **High** caps device pixel ratio at 2. **Mobile** caps it at 1 and reduces grass density. Narrow screens and coarse pointers start in Mobile with reflections off. Quality changes leave individual switches alone. Video recording holds the requested output dimensions.

## Effect coverage in Three.js r188

| Area | Implemented | Approximation or limitation |
| --- | --- | --- |
| Birds | Procedural lofts, layered cambered vanes, asymmetric feather placement, swept down, radial iris pigment, clearcoat, iridescence and articulated wings | Species share anatomical templates. Catalog lengths drive approximate scale. Life-size flock removes the default 1.75–1.9× enlargement and rebuilds the flock. Inspection fits the model to the screen. Branch grips are specific to inspection. GLBs use the uncurled toes and omit scenery. |
| Materials | Standard and physical PBR, 512² feather albedo, normals and packed occlusion, roughness and metalness, 1K scanned willow textures, procedural stone and soil | Feather occlusion and roughness are derived from local texture shading. Plumage is nonmetallic. The head and limbs remain visibly procedural at close zoom. |
| Environment | Multi-frequency terrain displacement, rounded masonry, instanced grass, wind, moving clouds, pollen, exponential haze, animated water, dynamic planar reflections and Fresnel response | Foliage uses backlighting to approximate transmission. Pond waves use scrolling normal layers and analytic rings for up to four visible swimmers. Without reflections the pond uses a single scrolling normal map. Toggling ripples stops wave animation. |
| Lighting | Local HDR environment lighting, directional sun, hemisphere fill, dawn/day/dusk, PCF shadow maps and contact shading from actual geometry | The forest panorama stays fixed across light presets. Indirect light comes from the environment and fill. The habitat uses a single shadow frustum. |
| Camera | Damped orbit, pose framing, WebGL 2 antialiasing, ACES filmic tone mapping and exposure | Forest blur simulates distant defocus. HDR lighting is tone mapped directly to the display canvas. |
| Performance | Geometry caching, batched meshes, grass tile frustum culling and distance thinning, simpler flock models, adaptive resolution | Bird detail changes by view. Grass is omitted from the reflection pass. JPEG files reduce transfer size only. |

## Outside this implementation

There are no scanned bird meshes, skin subsurface scattering, parallax occlusion, screen-space AO, cascaded shadows, volumetric fog or light shafts, simulated fluid dynamics, multi-bounce global illumination, selective bloom, LUT grading, depth-aware lens blur, motion blur, compressed GPU textures, HDR display output or WebGPU backend. The scene contains no glass objects. The renderer prioritizes bird detail and a responsive WebGL 2 viewport.

## Assets

The local files in `public/` are from Poly Haven under [CC0](https://polyhaven.com/license).

- [Forest Slope](https://polyhaven.com/a/forest_slope) supplies the 1K Radiance HDR panorama.
- [Bark Willow 02](https://polyhaven.com/a/bark_willow_02) supplies the 1K diffuse, OpenGL normal and packed occlusion, roughness and metalness images for the inspection branch.
