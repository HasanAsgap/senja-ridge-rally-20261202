// SENJA RIDGE RALLY — track definitions and geometry.
// A track is a closed loop of control points, smoothed with Catmull-Rom into
// evenly spaced samples. Every sample knows its position, tangent and
// distance along the lap, so physics, AI and race timing all share one source
// of truth. Decorations are placed with a seeded RNG, so the same track
// always looks the same.

import { TRACK } from './config.js';

/** Small deterministic RNG (mulberry32) — same seed, same track, every run. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Sample a closed control-point loop into dense centreline samples. */
export function sampleLoop(points, perSegment) {
  const n = points.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < perSegment; k += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, k / perSegment));
    }
  }
  const samples = [];
  let dist = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const prev = raw[(i - 1 + raw.length) % raw.length];
    const cur = raw[i];
    const next = raw[(i + 1) % raw.length];
    if (i > 0) dist += Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
    samples.push({ x: cur[0], y: cur[1], angle, dist });
  }
  const length = dist + Math.hypot(raw[0][0] - raw[raw.length - 1][0], raw[0][1] - raw[raw.length - 1][1]);
  // Curvature per sample, from the turn of the tangent over the local span.
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[(i - 4 + samples.length) % samples.length].angle;
    const b = samples[(i + 4) % samples.length].angle;
    let turn = b - a;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const span = 8 * (length / samples.length);
    // Signed: positive when the road bends clockwise on screen (y is down).
    samples[i].curvature = turn / span;
  }
  return { samples, length };
}

function distanceToSamples(x, y, samples, stride) {
  let best = Infinity;
  for (let i = 0; i < samples.length; i += stride) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** Nearest centreline sample to (x, y), searching a window around a hint. */
export function nearestSample(track, x, y, hint) {
  const samples = track.samples;
  const n = samples.length;
  const window = 48;
  let bestIndex = hint;
  let bestD = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = (hint + k + n) % n;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      bestIndex = i;
    }
  }
  // No global fallback: if the car is far from its hint (knocked into the
  // infield, say), the caller keeps the old index instead of teleporting
  // progress to the other side of the loop.
  return { index: bestIndex, dist: Math.sqrt(bestD) };
}

function buildDecorations(track, rng, kinds) {
  const decorations = [];
  const minX = track.bounds.minX - 80;
  const maxX = track.bounds.maxX + 80;
  const minY = track.bounds.minY - 80;
  const maxY = track.bounds.maxY + 80;
  const clear = TRACK.roadHalfWidth + TRACK.shoulderWidth + 34;
  let attempts = 0;
  while (decorations.length < kinds.count && attempts < kinds.count * 30) {
    attempts += 1;
    const x = minX + rng() * (maxX - minX);
    const y = minY + rng() * (maxY - minY);
    if (distanceToSamples(x, y, track.samples, 3) < clear) continue;
    if (track.shortcut && distanceToSamples(x, y, track.shortcut.samples, 1) < clear) continue;
    const roll = rng();
    const kind = roll < 0.62 ? kinds.tree : roll < 0.8 ? 'rock' : kinds.extra;
    decorations.push({ kind, x, y, size: 14 + rng() * 26, seed: rng() });
  }
  // Tyre stacks guard the outside of the sharpest corners, kept away from
  // the start line so the grid never sits in a pile of black dots.
  const byCurve = [...track.samples]
    .filter((s) => Math.abs(s.dist) > 200 && Math.abs(track.length - s.dist) > 200)
    .sort((a, b) => Math.abs(b.curvature) - Math.abs(a.curvature))
    .slice(0, 12);
  for (const s of byCurve) {
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    const outside = (s.curvature > 0 ? 1 : -1);
    decorations.push({
      kind: 'tyres',
      x: s.x + nx * outside * (TRACK.roadHalfWidth + 30),
      y: s.y + ny * outside * (TRACK.roadHalfWidth + 30),
      size: 16,
      seed: 0.5,
    });
  }
  return decorations;
}

function finishTrack(def) {
  const { samples, length } = sampleLoop(def.points, TRACK.samplesPerSegment);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }
  const track = {
    ...def,
    samples,
    length,
    bounds: { minX, minY, maxX, maxY },
    shortcut: null,
  };
  if (def.shortcut) {
    const n = samples.length;
    const entryIndex = Math.floor(n * def.shortcut.entryFrac);
    const exitIndex = Math.floor(n * def.shortcut.exitFrac);
    const a = samples[entryIndex];
    const b = samples[exitIndex];
    const steps = 26;
    const sSamples = [];
    let sDist = 0;
    let prev = null;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      if (prev) sDist += Math.hypot(x - prev[0], y - prev[1]);
      prev = [x, y];
      sSamples.push({ x, y, dist: sDist });
    }
    const mappedSpan = b.dist - a.dist;
    for (const s of sSamples) {
      s.progress = a.dist + (s.dist / sDist) * mappedSpan;
    }
    track.shortcut = { entryIndex, exitIndex, samples: sSamples, length: sDist, entryDist: a.dist, exitDist: b.dist };
  }
  track.decorations = buildDecorations(track, mulberry32(def.seed), def.decorationKinds);
  return track;
}

/** Grid slot for starting position `place` (0 = pole). */
export function gridSlot(track, place) {
  const row = Math.floor(place / TRACK.gridColumns);
  const col = place % TRACK.gridColumns;
  const back = 34 + row * TRACK.gridRowGap;
  const n = track.samples.length;
  let idx = Math.round(((track.length - back) / track.length) * n) % n;
  const s = track.samples[idx];
  const lateral = (col === 0 ? -1 : 1) * (TRACK.gridColumnGap / 2);
  const nx = Math.cos(s.angle + Math.PI / 2);
  const ny = Math.sin(s.angle + Math.PI / 2);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, angle: s.angle, index: idx };
}

export const TRACKS = [
  finishTrack({
    id: 'lembah-senja',
    name: 'LEMBAH SENJA',
    tagline: 'Pita pegunungan — hairpin & S-curve',
    seed: 20261203,
    halfWidth: TRACK.roadHalfWidth,
    decorationKinds: { count: 150, tree: 'pine', extra: 'building' },
    points: [
      [180, 640], [450, 660], [750, 660], [1000, 650], [1150, 600], [1200, 450],
      [1150, 300], [1000, 200], [800, 170], [600, 190], [450, 280], [300, 220],
      [180, 280], [120, 420], [130, 550], [160, 620],
    ],
  }),
  finishTrack({
    id: 'pantai-karang',
    name: 'PANTAI KARANG',
    tagline: 'Sweeper pantai + jalan pintas tanah',
    seed: 777001,
    halfWidth: TRACK.roadHalfWidth,
    decorationKinds: { count: 130, tree: 'palm', extra: 'building' },
    points: [
      [180, 600], [500, 640], [850, 640], [1100, 600], [1180, 420], [1100, 220],
      [850, 150], [550, 140], [300, 170], [160, 280], [140, 450], [150, 560],
    ],
    // Dirt shortcut: cuts the west corners. Entry ~55% of the lap, exit ~72%.
    // It is shorter in metres but dirt is slower, so it is a tactic, not a gift.
    shortcut: { entryFrac: 0.55, exitFrac: 0.72 },
  }),
];

// No post-processing needed: finishTrack resolves the shortcut before
// decorations are placed, so nothing is ever built on the dirt road.
