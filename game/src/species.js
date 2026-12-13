// The lake's residents, baits and gear. Every species carries the colours and
// proportions the renderer needs to draw it as itself, plus where it feeds,
// when it feeds, and how hard it fights once hooked.
//
// Zones: 0 = reed shallows, 1 = the drop-off, 2 = the deep hole.
// Depths are fractions of the water column, 0 at the surface, 1 at the bed.
// Activity is [afternoon, sunset, dusk, night] feeding appetite, 0..1.

export const SPECIES = [
  {
    id: "perch",
    name: "Sun Perch",
    latin: "Perca solis",
    body: "deep",
    back: "#7a8c3a",
    flank: "#c9b458",
    belly: "#f2d98c",
    fin: "#e07840",
    bars: 5,
    lengthCm: [14, 26],
    weightKg: [0.08, 0.45],
    coinsPerKg: 26,
    zones: [0, 1],
    depth: [0.15, 0.45],
    bait: { worm: 1.0, minnow: 0.35, glow: 0.2 },
    activity: [1.0, 0.9, 0.45, 0.1],
    fight: 0.35,
    blurb: "Bold little bars of brass; first to any worm in the reeds.",
  },
  {
    id: "trout",
    name: "Ember Trout",
    latin: "Salmo emberis",
    body: "torpedo",
    back: "#4d6b5a",
    flank: "#9db8a4",
    belly: "#eef0dc",
    fin: "#c96f4a",
    stripe: "#e88ca0",
    speckles: true,
    lengthCm: [24, 46],
    weightKg: [0.3, 1.6],
    coinsPerKg: 44,
    zones: [1, 0],
    depth: [0.25, 0.6],
    bait: { worm: 0.8, minnow: 0.7, glow: 0.3 },
    activity: [0.7, 1.0, 0.8, 0.3],
    fight: 0.6,
    blurb: "Speckled and quick; rises hardest as the light goes amber.",
  },
  {
    id: "pike",
    name: "Northern Pike",
    latin: "Esox borealis",
    body: "pike",
    back: "#3f5a3c",
    flank: "#6d8a54",
    belly: "#e6e8c8",
    fin: "#8a5a34",
    spots: "#d8e0a8",
    lengthCm: [45, 92],
    weightKg: [0.9, 5.2],
    coinsPerKg: 38,
    zones: [0, 1],
    depth: [0.35, 0.7],
    bait: { worm: 0.15, minnow: 1.0, glow: 0.4 },
    activity: [0.8, 0.85, 0.6, 0.25],
    fight: 0.85,
    blurb: "A duck-billed ambush in the weed edge. Mind the teeth.",
  },
  {
    id: "catfish",
    name: "Whisker Catfish",
    latin: "Silurus barbatus",
    body: "catfish",
    back: "#3c4a63",
    flank: "#5d708c",
    belly: "#cfd6dd",
    fin: "#46586e",
    barbels: true,
    lengthCm: [40, 85],
    weightKg: [1.1, 6.5],
    coinsPerKg: 30,
    zones: [2, 1],
    depth: [0.7, 0.98],
    bait: { worm: 0.7, minnow: 0.8, glow: 0.5 },
    activity: [0.35, 0.6, 0.95, 1.0],
    fight: 0.9,
    blurb: "All whisker and muscle along the deep bed after dark.",
  },
  {
    id: "koi",
    name: "Golden Koi",
    latin: "Cyprinus aurum",
    body: "koi",
    back: "#e8e2d2",
    flank: "#f4ecd8",
    belly: "#fbf6e8",
    fin: "#f0c890",
    patches: "#e07828",
    flowingFins: true,
    lengthCm: [38, 68],
    weightKg: [1.4, 4.8],
    coinsPerKg: 120,
    zones: [2, 1],
    depth: [0.3, 0.65],
    bait: { worm: 0.25, minnow: 0.1, glow: 1.0 },
    activity: [0.15, 0.55, 1.0, 0.7],
    fight: 0.75,
    blurb: "The lake's rumour, gilded. Comes to a glow at last light.",
  },
  {
    id: "eel",
    name: "Moon Eel",
    latin: "Anguilla lunae",
    body: "eel",
    back: "#5a7a9c",
    flank: "#93b4cc",
    belly: "#e4eef4",
    fin: "#7a9cba",
    glow: true,
    lengthCm: [55, 110],
    weightKg: [0.5, 2.4],
    coinsPerKg: 85,
    zones: [2],
    depth: [0.45, 0.85],
    bait: { worm: 0.2, minnow: 0.3, glow: 0.9 },
    activity: [0.0, 0.2, 0.75, 1.0],
    fight: 0.7,
    blurb: "A ribbon of moonlight that only swims once the stars do.",
  },
  {
    id: "boot",
    name: "Old Boot",
    latin: "Caliga perdita",
    body: "boot",
    back: "#5a4632",
    flank: "#6e5840",
    belly: "#4a3826",
    fin: "#3c2c1e",
    lengthCm: [27, 29],
    weightKg: [0.6, 0.7],
    coinsPerKg: 2,
    zones: [0, 1, 2],
    depth: [0.8, 1.0],
    bait: { worm: 0.06, minnow: 0.06, glow: 0.06 },
    activity: [0.4, 0.4, 0.4, 0.4],
    fight: 0.05,
    blurb: "Someone's left. The lake keeps what it is given.",
  },
];

export const BAITS = [
  { id: "worm", name: "Garden Worm", price: 0, note: "Free, and the perch swear by it." },
  { id: "minnow", name: "Silver Minnow", price: 2, note: "Pike and catfish cannot resist." },
  { id: "glow", name: "Glow Grub", price: 6, note: "Shines for koi and moon eels at dusk." },
];

// Gear lines, three tiers each. `effect` is read by the cast, fight and till.
export const GEAR = [
  {
    id: "rod",
    name: "Rod",
    tiers: [
      { name: "Hazel Stick", price: 0, cast: 1.0 },
      { name: "Split-Cane Rod", price: 45, cast: 1.22 },
      { name: "Emberglass Rod", price: 110, cast: 1.45 },
    ],
    note: "Longer casts reach the deep hole.",
  },
  {
    id: "line",
    name: "Line",
    tiers: [
      { name: "Cotton Twine", price: 0, tension: 1.0 },
      { name: "Braided Silk", price: 40, tension: 1.35 },
      { name: "Spiderwire", price: 100, tension: 1.75 },
    ],
    note: "Holds more tension before it sings and snaps.",
  },
  {
    id: "tackle",
    name: "Tackle",
    tiers: [
      { name: "Bent Pin", price: 0, allure: 1.0 },
      { name: "Barbed Hooks", price: 35, allure: 1.3 },
      { name: "Lantern Lures", price: 90, allure: 1.65 },
    ],
    note: "Fish find the bait sooner and bite surer.",
  },
  {
    id: "creel",
    name: "Creel",
    tiers: [
      { name: "Canvas Sack", price: 0, value: 1.0 },
      { name: "Wicker Creel", price: 30, value: 1.15 },
      { name: "Ice-Lined Creel", price: 80, value: 1.35 },
    ],
    note: "A fresher catch sells for more at the till.",
  },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id);
}

// Feeding appetite of a species at day-fraction t (0 afternoon .. 1 night),
// interpolated across the four activity marks.
export function activityAt(species, t) {
  const marks = species.activity;
  const x = Math.min(0.999, Math.max(0, t)) * (marks.length - 1);
  const i = Math.floor(x);
  return marks[i] + (marks[i + 1] - marks[i]) * (x - i);
}
