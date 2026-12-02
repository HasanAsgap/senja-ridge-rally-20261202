// SENJA RIDGE RALLY — arcade car physics.
// One model for player and AI alike: a forward speed plus a lateral slide
// that grip damps away. The handbrake cuts grip so the car slides — that is
// the drift — and sliding well is faster through a hairpin than braking is.

import { RACE, TRACK, NITRO } from './config.js';
import { nearestSample } from './track-data.js';

export function createCar(def, track, place, isPlayer, grid) {
  return {
    def,
    isPlayer,
    name: def.name,
    x: grid.x,
    y: grid.y,
    angle: grid.angle,
    // Velocity is stored as forward speed + lateral slide, rebuilt each step.
    forwardSpeed: 0,
    lateralSpeed: 0,
    sampleIndex: grid.index,
    onShortcut: false,
    surface: 'road',
    surfaceFactor: 1,
    offTrack: 0,
    drifting: false,
    driftTime: 0,
    nitro: 40,
    nitroTime: 0,
    totalProgress: -(34 + Math.floor(place / 2) * TRACK.gridRowGap),
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    lastLap: null,
    finished: false,
    finishTime: null,
    position: place + 1,
    gapAhead: null,
    lastOvertakeCheck: place + 1,
    steering: 0,
    throttle: 0,
    passTimer: 0,
    passOffset: 0,
    radius: def.length * 0.55,
  };
}

/** Work out what surface the car is on and how much it slows it down. */
function surfaceAt(track, car) {
  const main = nearestSample(track, car.x, car.y, car.sampleIndex);
  let best = { index: main.index, dist: main.dist, shortcut: false, progress: track.samples[main.index].dist };
  // Only trust the nearest sample while the car is near the road. Far away
  // (knocked into the infield), keep the old index: progress then stalls
  // instead of teleporting to the other side of the loop.
  const mainTrusted = main.dist < 150;
  if (track.shortcut && car.isPlayer && car.shortcutAllowed) {
    // The dirt shortcut is the player's choice, never the AI's: an AI that
    // flips onto it by proximity freezes its progress and gets stuck. The
    // player enters it only by driving clearly onto the dirt, or through
    // the entry gate where the two roads meet; the player leaves it at the
    // exit gate or by driving off the dirt.
    const sc = track.shortcut.samples;
    let bi = 0;
    let bd = Infinity;
    for (let i = 0; i < sc.length; i += 1) {
      const dx = sc[i].x - car.x;
      const dy = sc[i].y - car.y;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    const d = Math.sqrt(bd);
    const entry = sc[0];
    const exit = sc[sc.length - 1];
    const distEntry = Math.hypot(car.x - entry.x, car.y - entry.y);
    const distExit = Math.hypot(car.x - exit.x, car.y - exit.y);
    // The chord leaves the main road at an angle: a car just driving the
    // main line through the entry must not flip. Only a car pointed along
    // the dirt road (or already clearly on it) takes the shortcut.
    const chordAngle = Math.atan2(exit.y - entry.y, exit.x - entry.x);
    let headingDiff = chordAngle - car.angle;
    while (headingDiff > Math.PI) headingDiff -= 2 * Math.PI;
    while (headingDiff < -Math.PI) headingDiff += 2 * Math.PI;
    if (car.onShortcut) {
      if (d > 60 || distExit < 45) {
        car.onShortcut = false;
      } else {
        best = { index: bi, dist: d, shortcut: true, progress: sc[bi].progress };
      }
    } else if ((d < 40 && main.dist > 40) || (distEntry < 25 && Math.abs(headingDiff) < 0.7 && Math.abs(best.progress - track.shortcut.entryDist) < 60)) {
      car.onShortcut = true;
      best = { index: bi, dist: d, shortcut: true, progress: sc[bi].progress };
    }
  }
  if (!best.shortcut && mainTrusted) car.sampleIndex = best.index;
  car.onShortcut = best.shortcut;
  const edge = TRACK.roadHalfWidth;
  const full = edge + TRACK.shoulderWidth + TRACK.offTrackBlend;
  let off = 0;
  if (best.dist > edge) off = Math.min(1, (best.dist - edge) / (full - edge));
  car.offTrack = off;
  if (best.shortcut) {
    car.surface = 'dirt';
    car.surfaceFactor = 1 - (1 - RACE.dirtTopSpeedFactor) * 1;
  } else if (off <= 0) {
    car.surface = 'road';
    car.surfaceFactor = 1;
  } else {
    car.surface = 'off';
    car.surfaceFactor = 1 - (1 - RACE.offTrackTopSpeedFactor) * off;
  }
  return best;
}

/**
 * One physics step. `input` is { throttle (-1..1), steer (-1..1),
 * handbrake (bool), nitro (bool) }. Returns { hit } for sound/shake.
 */
export function stepCarPhysics(car, input, track, dt) {
  const def = car.def;
  const surface = surfaceAt(track, car);
  const gripBase = input.handbrake ? def.driftGrip : def.grip;
  const grip = gripBase * (car.surface === 'road' ? 1 : car.surface === 'dirt' ? RACE.dirtGripFactor : 1 - (1 - RACE.offTrackGripFactor) * car.offTrack);
  const topSpeed = def.topSpeed * car.surfaceFactor * (car.nitroTime > 0 ? NITRO.boostFactor : 1);
  const accel = def.accel * (car.surface === 'road' ? 1 : car.surface === 'dirt' ? 0.8 : 1 - (1 - RACE.offTrackAccelFactor) * car.offTrack);

  car.drifting = input.handbrake && Math.abs(car.forwardSpeed) > 9 && Math.abs(input.steer) > 0.15;
  if (car.drifting) {
    car.driftTime += dt;
    car.nitro = Math.min(NITRO.max, car.nitro + NITRO.gainWhileDrifting * dt);
  } else {
    car.driftTime = 0;
  }
  if (input.nitro && car.nitro >= NITRO.minToUse && car.nitroTime <= 0) {
    car.nitroTime = NITRO.boostSeconds;
  }
  if (car.nitroTime > 0) {
    car.nitroTime -= dt;
    car.nitro = Math.max(0, car.nitro - NITRO.drainPerSecond * dt);
  }

  // Longitudinal: gas, brake, reverse, drag, top-speed ease.
  let f = car.forwardSpeed;
  if (input.throttle > 0) {
    f += (f < 0 ? def.brake : accel) * input.throttle * dt;
  } else if (input.throttle < 0) {
    if (f > 0.5) f += def.brake * input.throttle * dt;
    else f += accel * 0.7 * input.throttle * dt;
  }
  f -= f * 0.12 * dt;
  if (f > def.reverseTop * -1 && f < 0) f = Math.max(f, -def.reverseTop);
  if (f > topSpeed) f += (topSpeed - f) * Math.min(1, 1.6 * dt);
  car.forwardSpeed = f;

  // Steering: stronger at low speed, calmer at top speed, sharper in a drift.
  const speedFactor = Math.max(-1, Math.min(1, f / 14)) / (1 + Math.max(0, f) * 0.011);
  const steerRate = def.steerRate * (car.drifting ? 1.4 : 1);
  car.angle += input.steer * steerRate * speedFactor * dt;
  car.steering = input.steer;

  // Lateral slide: grip damps it away; drifting lets it live.
  car.lateralSpeed *= Math.exp(-grip * dt);
  // A drifting car keeps sliding sideways a little from the steering itself.
  if (car.drifting) car.lateralSpeed += input.steer * 26 * dt;

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const lx = -fy;
  const ly = fx;
  const vx = fx * car.forwardSpeed + lx * car.lateralSpeed;
  const vy = fy * car.forwardSpeed + ly * car.lateralSpeed;
  car.x += vx * dt;
  car.y += vy * dt;

  // Race progress from the centreline (or the shortcut's mapped progress).
  const samples = track.samples;
  const n = samples.length;
  // The nearest sample jumps in whole-sample steps (7-10 m), so a step's
  // progress change is bounded by what the car could really travel plus a
  // sample and a half. Anything larger is a snapped sample, never travel.
  const spacing = track.length / samples.length;
  const stepLimit = (Math.abs(car.forwardSpeed) + 8) * dt + spacing * 1.5;
  if (!car.onShortcut) {
    const now = samples[car.sampleIndex].dist;
    const prevIndex = car.prevSampleIndex === undefined ? car.sampleIndex : car.prevSampleIndex;
    const prev = samples[prevIndex].dist;
    let d = now - prev;
    if (d < -track.length / 2) d += track.length;
    if (d > track.length / 2) d -= track.length;
    d = Math.max(-stepLimit, Math.min(stepLimit, d));
    car.totalProgress += d;
    car.prevSampleIndex = car.sampleIndex;
  } else {
    const lapBase = car.totalProgress < 0 ? 0 : Math.floor(car.totalProgress / track.length) * track.length;
    const target = lapBase + surface.progress;
    if (target > car.totalProgress && target - car.totalProgress <= stepLimit) car.totalProgress = target;
    car.prevSampleIndex = car.sampleIndex;
  }
  const lap = Math.max(1, Math.floor(car.totalProgress / track.length) + 1);
  car.lap = Math.min(RACE.laps, lap);
  return { hit: false };
}

/** Soft circle collision between two cars. Returns true when they touched.
 * Impulse-based: only cars that are actually closing on each other trade
 * speed, so two cars brushing side by side do not grind each other to a
 * standstill lap after lap. Positions always separate. */
export function applyCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.radius + b.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Velocity vectors from each car's forward + lateral speed.
  const afx = Math.cos(a.angle);
  const afy = Math.sin(a.angle);
  const alx = -afy;
  const aly = afx;
  const bfx = Math.cos(b.angle);
  const bfy = Math.sin(b.angle);
  const blx = -bfy;
  const bly = bfx;
  const avx = afx * a.forwardSpeed + alx * a.lateralSpeed;
  const avy = afy * a.forwardSpeed + aly * a.lateralSpeed;
  const bvx = bfx * b.forwardSpeed + blx * b.lateralSpeed;
  const bvy = bfy * b.forwardSpeed + bly * b.lateralSpeed;
  const relVn = (bvx - avx) * nx + (bvy - avy) * ny;
  if (relVn >= 0) return true;
  // Equal masses, restitution 0.3: trade the closing speed along the normal.
  const j = (-(1 + 0.3) * relVn) / 2;
  const avx2 = avx - j * nx;
  const avy2 = avy - j * ny;
  const bvx2 = bvx + j * nx;
  const bvy2 = bvy + j * ny;
  a.forwardSpeed = avx2 * afx + avy2 * afy;
  a.lateralSpeed = avx2 * alx + avy2 * aly;
  b.forwardSpeed = bvx2 * bfx + bvy2 * bfy;
  b.lateralSpeed = bvx2 * blx + bvy2 * bly;
  return true;
}

export function speedKmh(car) {
  return Math.abs(car.forwardSpeed) * 3.6;
}
