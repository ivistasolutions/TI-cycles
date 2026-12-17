// ─────────────────────────────────────────────────────────────
// TI Cycles bicycle catalogue used by the selection screen and the game.
// Product photos live in /public/bikes/ (supplied by TI Cycles).
//
// TO ADD THE REAL 3D MODEL FOR A BIKE:
//   Put the GLB in /public/models/ and set `model: '/models/<file>.glb'`.
//   The game then uses it instead of the temporary placeholder. If the model
//   faces the wrong way, set modelFit.rotationY (radians). List wheel node
//   names in modelFit.wheelNodes to make them spin.
//
// TO ADD ANOTHER BIKE (e.g. Montra Reverb / Downtown):
//   Copy an entry, give it a new id, photo and placeholder style.
//
// `placeholder` only drives the temporary procedural 3D bike, matched to the
// photo's frame type, colours and visible features. It is not the real model.
// `type` links a bike to its level (mtb → Mountain Adventure, road → City Speed,
// hybrid → Nature Explorer, bmx → Extreme Stunts). The current catalogue has no dedicated
// road bike or BMX, so the closest products stand in: Mach City Vienna (fast flat-bar
// city bike) for road and BSA Basher (small-wheel kids' bike) for BMX. Add real road/BMX
// products here when photos/models are available.
// `stats` are in-game handling values (1–5), NOT product specifications.
// Category / highlights below describe only what is visible in the photo;
// replace them with official copy from the product pages.
// ─────────────────────────────────────────────────────────────

export const BIKES = [
  {
    id: 'hercules-roadeo-draugr',
    brand: 'Hercules',
    series: 'Roadeo',
    name: 'Draugr',
    type: 'mtb',
    category: 'Mountain bike',
    highlights: ['Front suspension fork', 'Front & rear disc brakes', 'Wide knobby tyres'],
    colourway: 'Green / lime',
    image: '/bikes/hercules-roadeo-draugr.webp',
    model: null,
    modelFit: { length: 1.75, rotationY: 0, wheelNodes: [] },
    placeholder: { style: 'mtb', frame: '#3f5a2e', rear: '#3f5a2e', fork: '#16181c', accent: '#8fd12a', decal: 'ROADEO', decalColor: '#f2f2f2', rims: '#16181c' },
    stats: { speed: 4, handling: 4, jump: 5 },
  },
  {
    id: 'hercules-roadeo-beast',
    brand: 'Hercules',
    series: 'Roadeo',
    name: 'Beast',
    type: 'mtb',
    category: 'Mountain bike',
    highlights: ['Front suspension fork', 'Front & rear disc brakes', 'Wide knobby tyres'],
    colourway: 'Titanium / black',
    image: '/bikes/hercules-roadeo-beast.webp',
    model: null,
    modelFit: { length: 1.75, rotationY: 0, wheelNodes: [] },
    placeholder: { style: 'mtb', frame: '#b9b3ab', rear: '#141518', fork: '#16181c', accent: '#d8d2c8', decal: 'ROADEO', decalColor: '#f4f4f4', rims: '#16181c' },
    stats: { speed: 4, handling: 5, jump: 4 },
  },
  {
    id: 'montra-reggae',
    brand: 'Montra',
    name: 'Reggae',
    type: 'mtb',
    category: 'Electric bike',
    highlights: ['Down-tube battery', 'Front suspension fork', 'Front & rear disc brakes'],
    colourway: 'Teal',
    image: '/bikes/montra-reggae.webp',
    model: null,
    modelFit: { length: 1.8, rotationY: 0, wheelNodes: [] },
    placeholder: { style: 'ebike', frame: '#2a7f86', fork: '#16181c', accent: '#2a9da6', decal: 'montra', decalColor: '#f4f4f4', rims: '#16181c' },
    stats: { speed: 5, handling: 4, jump: 3 },
  },
  {
    id: 'mach-city-vienna',
    brand: 'Mach City',
    name: 'Vienna',
    type: 'road',
    category: 'City bike',
    highlights: ['Lightweight city frame', 'Rigid fork', 'Slick city tyres'],
    colourway: 'Silver',
    image: '/bikes/mach-city-vienna.webp',
    model: null,
    modelFit: { length: 1.8, rotationY: 0, wheelNodes: [] },
    placeholder: { style: 'city', frame: '#c4c7cc', fork: '#c4c7cc', accent: '#3a3d44', decal: 'MACH CITY', decalColor: '#1d1f24', rims: '#d5d8dd' },
    stats: { speed: 5, handling: 4, jump: 3 },
  },
  {
    id: 'bsa-ladybird-breeze',
    brand: 'BSA',
    series: 'Ladybird',
    name: 'Breeze',
    type: 'hybrid',
    category: 'Step-through city bike',
    highlights: ['Low step-through frame', 'Front basket & rear carrier', 'Full mudguards & chain cover'],
    colourway: 'Magenta / pink',
    image: '/bikes/bsa-ladybird-breeze.webp',
    model: null,
    modelFit: { length: 1.85, rotationY: 0, wheelNodes: [] },
    placeholder: { style: 'ladies', frame: '#b3134f', fork: '#b3134f', accent: '#ff6fb0', guard: '#f47db6', decal: 'LADYBIRD', decalColor: '#f8e6ef', rims: '#cfd2d7' },
    stats: { speed: 3, handling: 5, jump: 3 },
  },
  {
    id: 'bsa-basher',
    brand: 'BSA',
    name: 'Basher',
    type: 'bmx',
    category: 'Kids’ bike',
    highlights: ['Front suspension fork', 'Mudguards & chain cover', 'Knobby tyres'],
    colourway: 'Purple / navy',
    image: '/bikes/bsa-basher.webp',
    model: null,
    modelFit: { length: 1.45, rotationY: 0, wheelNodes: [] },
    placeholder: { style: 'kids', frame: '#a98bd8', rear: '#a98bd8', fork: '#1c2342', accent: '#6b4fb8', guard: '#141518', decal: 'BSA', decalColor: '#2a2350', rims: '#16181c' },
    stats: { speed: 3, handling: 5, jump: 5 },
  },
];

export const bikeTitle = (b) => [b.brand, b.series, b.name].filter((x, i, a) => x && a.indexOf(x) === i).join(' ');

export const getBike = (id) => BIKES.find((b) => b.id === id) || BIKES[0];

export const TYPE_LABELS = { mtb: 'MTB', road: 'Road', hybrid: 'Hybrid', bmx: 'BMX' };
export const bikesOfType = (type) => BIKES.filter((b) => b.type === type);
