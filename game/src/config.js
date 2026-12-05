// Tuning and the map of the Veridian Reach: every place worth flying to.
// Starlight Drift is an original game: its names, art, sounds and writing are its own.
export const STEP = 1 / 60;

export const WORLD = { width: 3600, height: 2400 };

export const SHIP = {
  radius: 14,
  turnRate: 3.6, // radians per second
  thrust: 300, // acceleration at full throttle
  brake: 3.2, // velocity damping per second while braking
  drag: 0.22, // gentle drift decay, so the ship glides
  maxSpeed: 430,
};

export const FUEL = {
  max: 100,
  burnPerSecond: 6, // at full throttle
  refillPerSecond: 30, // docked at a beacon or depot
};

export const HULL = { max: 100, hitDamage: 10 };

export const SCAN = {
  range: 160, // must be this close to a site to scan it
  perSecond: 0.45, // scan completes in a little over two seconds
  maxSpeed: 70, // the ship must be nearly still to hold a scan
};

export const DOCK = { range: 95, maxSpeed: 85 }; // how close and slow to refuel or finish

export const SITES = [
  {
    id: 'ember', name: 'Ember', kind: 'molten world',
    x: 1150, y: 520, radius: 46, color: '#e86a2c', glow: '#ff9a4d',
    survey: 'Lava channels map a young crust; heat shimmers above the flow.',
  },
  {
    id: 'tide', name: 'Tide', kind: 'ocean world',
    x: 2250, y: 420, radius: 54, color: '#3f8fd2', glow: '#7cc0f0',
    survey: 'One wide ocean under thin cloud; the tides tug at the survey buoys.',
  },
  {
    id: 'vesper', name: 'Vesper', kind: 'ringed giant',
    x: 3050, y: 1050, radius: 78, color: '#d9a441', glow: '#f0c268', ring: true,
    survey: 'Rings of ice and rock; the giant’s storms have rolled for centuries.',
  },
  {
    id: 'cinder', name: 'Cinder', kind: 'desert rock',
    x: 2650, y: 1950, radius: 42, color: '#b5533c', glow: '#d97b5f',
    survey: 'Dunes of iron dust; dry riverbeds cut the equator.',
  },
  {
    id: 'glimmer', name: 'Glimmer', kind: 'ice world',
    x: 1350, y: 2050, radius: 48, color: '#9fd8e8', glow: '#d4f0f8',
    survey: 'Frozen seas crack under aurora light; something glints below the ice.',
  },
  {
    id: 'hollow', name: 'Hollow', kind: 'derelict station',
    x: 650, y: 1350, radius: 30, color: '#9aa3ad', glow: '#c8d0d8',
    survey: 'A silent ring station, dark for decades; its log buoy still blinks.',
  },
];

export const HOME = {
  id: 'haven', name: 'Haven Beacon', x: 300, y: 220, radius: 26,
  color: '#7fe0a8', glow: '#b8f5d2',
};

export const DEPOTS = [
  { id: 'kestrel', name: 'Depot Kestrel', x: 1800, y: 1250, radius: 22, color: '#e8c85a', glow: '#f5dd8a' },
  { id: 'wren', name: 'Depot Wren', x: 2950, y: 1750, radius: 22, color: '#e8c85a', glow: '#f5dd8a' },
];

export const ANOMALIES = [
  { id: 'echo', name: 'Signal echo', x: 2000, y: 800, blurb: 'A repeating signal with no sender; the pattern looks like a countdown.' },
  { id: 'probe', name: 'Old probe', x: 900, y: 1750, blurb: 'A probe from a first survey, its camera still warm, its maps intact.' },
  { id: 'vein', name: 'Mineral vein', x: 3200, y: 500, blurb: 'A bright seam of ore in a bare rock; the hold fills fast here.' },
];

export const BELTS = [
  { cx: 1500, cy: 1000, rx: 520, ry: 260, count: 22 },
  { cx: 2700, cy: 1400, rx: 430, ry: 220, count: 16 },
];

export const STARS = 320;
