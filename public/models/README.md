# Bicycle 3D models

Put official TI Cycles GLB/GLTF models here, e.g. `hercules-roadeo-draugr.glb`,
then set `model: '/models/hercules-roadeo-draugr.glb'` for that bike in `lib/bikes.js`.

- Any scale or origin is fine: the game auto-fits the model to `modelFit.length` metres and sits it on the ground.
- The bike should face -Z (forward). If not, set `modelFit.rotationY` (radians, e.g. `Math.PI / 2`).
- To make the wheels spin, list the wheel node names in `modelFit.wheelNodes`.
- Keep files light for web: Draco/Meshopt-compressed, 1K–2K textures, ideally under 5 MB per bike.
- If a model fails to load, the game falls back to the placeholder bike automatically.
