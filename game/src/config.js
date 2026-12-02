// SENJA RIDGE RALLY — all tuning numbers live here, nowhere else.
// World units are metres. Speeds are m/s (display converts to km/h).
// Every number below was chosen so the three cars feel different on the same track.

export const VIEW = { width: 1280, height: 800 };

export const RACE = {
  laps: 3,
  cars: 6,
  countdownSeconds: 3,
  // Rubber-band: AI ahead slows a touch, AI behind speeds a touch, so the
  // field stays close for a whole race without ever feeling scripted.
  rubberBandGapSeconds: 3,
  rubberBandStrength: 0.06,
  // Off-track (grass / sand / gravel) penalties.
  offTrackGripFactor: 0.55,
  offTrackAccelFactor: 0.6,
  offTrackTopSpeedFactor: 0.65,
  // Dirt shortcut surface (track 2 only).
  dirtGripFactor: 0.7,
  dirtTopSpeedFactor: 0.75,
};

// One entry per car. The differences are deliberately large (>=15% somewhere)
// so each car is a real choice, not a paint job.
export const CARS = [
  {
    id: 'komodo',
    name: 'KOMODO GT',
    tagline: 'Seimbang — mudah dikendalikan',
    body: '#e8491d',
    bodyDark: '#9e2c0e',
    accent: '#ffc53d',
    length: 46,
    width: 22,
    accel: 22,
    brake: 36,
    reverseTop: 12,
    topSpeed: 53,
    grip: 8.0,
    steerRate: 2.7,
    driftGrip: 1.4,
    engineNote: 82,
  },
  {
    id: 'elang',
    name: 'ELANG S',
    tagline: 'Ringan — tercepat, mudah selip',
    body: '#f5c518',
    bodyDark: '#a88408',
    accent: '#1d3557',
    length: 42,
    width: 20,
    accel: 26,
    brake: 33,
    reverseTop: 12,
    topSpeed: 56,
    grip: 5.5,
    steerRate: 3.0,
    driftGrip: 1.0,
    engineNote: 110,
  },
  {
    id: 'banteng',
    name: 'BANTENG R',
    tagline: 'Berat — grip kuat, rem pakem',
    body: '#1d7a8c',
    bodyDark: '#0f4a56',
    accent: '#f4f1de',
    length: 50,
    width: 24,
    accel: 18,
    brake: 42,
    reverseTop: 11,
    topSpeed: 50,
    grip: 11.0,
    steerRate: 2.4,
    driftGrip: 1.8,
    engineNote: 65,
  },
];

export const NITRO = {
  max: 100,
  gainWhileDrifting: 18,
  gainPerOvertake: 25,
  minToUse: 20,
  boostSeconds: 1.2,
  boostFactor: 1.25,
  drainPerSecond: 70,
};

export const TRACK = {
  roadHalfWidth: 62,
  shoulderWidth: 26,
  // Distance (metres) a car may stray past the road edge before it counts as
  // fully off-track. Between road edge and here the penalty blends in.
  offTrackBlend: 40,
  samplesPerSegment: 24,
  gridRows: 3,
  gridColumns: 2,
  gridRowGap: 72,
  gridColumnGap: 64,
};

export const CAMERA = {
  // World height visible at rest, and at top speed (zooms out as you go faster).
  viewHeightSlow: 620,
  viewHeightFast: 820,
  lookAheadSeconds: 0.35,
  shakeOnHit: 7,
  shakeOnDrift: 1.6,
};

export const COLORS = {
  duskSky: '#2b1a3e',
  duskHorizon: '#e8734a',
  grassDry: '#8a7a3f',
  grassDryDark: '#77682f',
  sand: '#d9b380',
  sea: '#1f7a8c',
  seaDeep: '#155e6e',
  asphalt: '#3a3a44',
  asphaltEdge: '#f2ead8',
  kerbRed: '#c0392b',
  kerbWhite: '#f5f0e1',
  gravel: '#a08b62',
  pine: '#1e4d2b',
  pineDark: '#163a20',
  rock: '#6b6b72',
  hudPanel: 'rgba(16, 12, 28, 0.72)',
  hudText: '#fdf6e3',
  hudAccent: '#ffc53d',
  finishBlack: '#141414',
  finishWhite: '#f8f8f8',
};
