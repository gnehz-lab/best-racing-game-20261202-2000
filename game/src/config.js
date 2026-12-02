// Game-wide constants: car handling specs, rival roster, colour themes for each setting.
export const SIM_DT = 1 / 120;          // fixed physics step (seconds)
export const KMH_PER_UNIT = 0.36;       // world units/s -> km/h shown on the speedometer
export const GRID_SLOT_GAP = 104;       // distance between starting rows
export const RACE_LAPS_DEFAULT = 3;

/** Three very different cars. Lengths are in world units (1 unit ~ 10 cm); wheelbase is bicycle-model length. */
export const CARS = [
  {
    id: 'needle', name: 'NEEDLE', tag: 'Open-wheel dart',
    blurb: 'Razor grip and instant turn-in. Light, so it flinches when touched.',
    length: 82, width: 40, wheelbase: 60, radius: 19, mass: 0.78,
    power: 590, vmax: 748, brake: 1300, latGrip: 1090, maxSteer: 0.64, steerFalloff: 430, hbGrip: 0.42, align: 2.6,
    stats: { speed: 3, grip: 5, accel: 4, weight: 1 },
    liveries: [['#ff6a2b', '#ffe6c2'], ['#e9eef8', '#1b2a4a'], ['#ffd23f', '#3d2a00']],
  },
  {
    id: 'bulldog', name: 'BULLDOG', tag: 'Rear-drive muscle',
    blurb: 'Huge top speed, heavy and tail-happy. Brake early or pay for it.',
    length: 88, width: 46, wheelbase: 64, radius: 22, mass: 1.3,
    power: 600, vmax: 782, brake: 1100, latGrip: 850, maxSteer: 0.56, steerFalloff: 380, hbGrip: 0.3, align: 1.7,
    stats: { speed: 5, grip: 2, accel: 5, weight: 5 },
    liveries: [['#1fb8a6', '#0d1f24'], ['#e63946', '#f1f1f1'], ['#7b5cff', '#e9e3ff']],
  },
  {
    id: 'gecko', name: 'GECKO', tag: 'Rally hatch',
    blurb: 'Balanced and playful: flick it sideways with the handbrake and power out.',
    length: 74, width: 40, wheelbase: 54, radius: 19, mass: 0.98,
    power: 550, vmax: 716, brake: 1200, latGrip: 1010, maxSteer: 0.7, steerFalloff: 400, hbGrip: 0.25, align: 2.0,
    stats: { speed: 2, grip: 4, accel: 3, weight: 3 },
    liveries: [['#9be15d', '#10361d'], ['#ff4fa3', '#fff0f7'], ['#5aa9ff', '#0a1f45']],
  },
];

export const RIVALS = [
  { name: 'JUNO', car: 0, livery: 1, skill: 0.985 },
  { name: 'MAKO', car: 1, livery: 0, skill: 0.995 },
  { name: 'PIXEL', car: 2, livery: 1, skill: 0.97 },
  { name: 'VEGA', car: 1, livery: 2, skill: 0.965 },
  { name: 'OZZY', car: 0, livery: 2, skill: 0.955 },
  { name: 'KIRA', car: 2, livery: 2, skill: 0.98 },
];

/** Colour themes: one per setting, used by the ground, road, scenery and weather renderers. */
export const THEMES = {
  quay: {
    night: true, weather: 'mist',
    ground: ['#06142b', '#0b2447', '#12376b'], groundGlow: '#2dd4ff',
    runoff: '#27324a', runoffSpeck: '#3b4866',
    road: '#353b52', roadLine: '#1b1e2a', roadEdge: '#e7ecff',
    kerbA: '#ff7a1a', kerbB: '#fff4e0',
    wallA: '#ff3d81', wallB: '#e8f0ff', wallBase: '#0b0e1a',
    lamp: '#ffb347', tint: 'rgba(8,16,48,0.20)', vignette: 'rgba(0,4,20,0.65)',
    accent: '#ff9f43', accent2: '#2dd4ff', shadow: 'rgba(0,0,20,0.45)',
    apron: { width: 330, color: '#141f3a', edge: '#0a1226', foam: 'rgba(130,220,255,0.35)' },
  },
  mesa: {
    night: false, weather: 'dust',
    ground: ['#c47a3d', '#d68f4b', '#a95f2d'], groundGlow: '#ffcf8a',
    runoff: '#e2b074', runoffSpeck: '#c9954f',
    road: '#4b4340', roadLine: '#352e2c', roadEdge: '#fff1dc',
    kerbA: '#d9382b', kerbB: '#fff4e6',
    wallA: '#ff7b3a', wallB: '#fff1dc', wallBase: '#4a2412',
    lamp: '#ffd9a0', tint: 'rgba(255,140,40,0.13)', vignette: 'rgba(70,20,0,0.55)',
    accent: '#ff7b3a', accent2: '#ffd166', shadow: 'rgba(70,25,5,0.40)',
    apron: { width: 300, color: 'rgba(235,185,120,0.55)', edge: 'rgba(120,60,20,0.18)', foam: 'rgba(255,240,200,0.12)' },
  },
  frost: {
    night: false, weather: 'snow',
    ground: ['#dce8f4', '#cfe0ef', '#eaf2fa'], groundGlow: '#ffffff',
    runoff: '#b9cde0', runoffSpeck: '#a2bad1',
    road: '#364154', roadLine: '#262e3d', roadEdge: '#f2f8ff',
    kerbA: '#2f7bff', kerbB: '#f4f9ff',
    wallA: '#3a4b6b', wallB: '#e5f0fb', wallBase: '#1a2438',
    lamp: '#c9ecff', tint: 'rgba(120,170,255,0.12)', vignette: 'rgba(10,25,60,0.55)',
    accent: '#58b6ff', accent2: '#c6f0ff', shadow: 'rgba(30,50,90,0.35)',
    apron: { width: 260, color: '#eef5fb', edge: 'rgba(150,185,220,0.5)', foam: 'rgba(255,255,255,0)' },
  },
};
