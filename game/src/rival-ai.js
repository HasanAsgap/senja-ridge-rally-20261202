// SENJA RIDGE RALLY — rival AI.
// Each rival follows the racing line, brakes early for corners (its target
// speed comes from the curvature ahead), and runs a gentle rubber-band so the
// field stays close for a whole race. No rival cheats: same physics, same
// top speeds, only a skill factor and a racing line.

import { RACE } from './config.js';
import { mulberry32 } from './track-data.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

export function createRival(car, seed) {
  const rng = mulberry32(seed);
  car.skill = 0.95 + rng() * 0.05;
  car.lineOffset = (rng() * 2 - 1) * 30;
  car.nitroPatience = 50 + rng() * 40;
  return car;
}

/** Target speed (m/s) from the sharpest corner in the lookahead window. */
export function targetSpeedForCurvature(track, car, skill) {
  const samples = track.samples;
  const n = samples.length;
  const spacing = track.length / n;
  const lookSamples = Math.max(10, Math.min(46, Math.round((car.forwardSpeed * 1.1) / spacing)));
  let maxCurve = 0;
  for (let k = 4; k <= lookSamples; k += 1) {
    const c = Math.abs(samples[(car.sampleIndex + k) % n].curvature);
    if (c > maxCurve) maxCurve = c;
  }
  // Lateral grip the tyres can hold through a corner, in m/s^2. The steering
  // geometry itself caps corner speed higher than this, so grip is the limit.
  const lateralGrip = 52 * skill;
  const cornerSpeed = maxCurve > 0.0004 ? Math.sqrt(lateralGrip / maxCurve) : 99;
  return Math.min(car.def.topSpeed * skill, cornerSpeed);
}

/** Sharpest corner in the lookahead window (for the drift decision). */
export function maxCurvatureAhead(track, car) {
  const samples = track.samples;
  const n = samples.length;
  const spacing = track.length / n;
  const lookSamples = Math.max(10, Math.min(46, Math.round((car.forwardSpeed * 1.1) / spacing)));
  let maxCurve = 0;
  for (let k = 4; k <= lookSamples; k += 1) {
    const c = Math.abs(samples[(car.sampleIndex + k) % n].curvature);
    if (c > maxCurve) maxCurve = c;
  }
  return maxCurve;
}

export function stepRivalAi(car, track, race, dt) {
  const samples = track.samples;
  const n = samples.length;
  const spacing = track.length / n;
  // Off the road, the lookahead target is the point the car left the road
  // at: steer back to it instead of chasing a stale point far ahead.
  const ahead = car.offTrack > 0.4
    ? 0
    : Math.max(6, Math.min(26, Math.round((Math.abs(car.forwardSpeed) * 0.5) / spacing)));
  const target = samples[(car.sampleIndex + ahead) % n];
  // A finished car cruises on the outside, out of the racing line, so it
  // never becomes a rolling roadblock for cars still racing.
  const lineOffset = car.finished ? 52 : car.lineOffset;
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * lineOffset;
  const ty = target.y + ny * lineOffset;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(wantAngle, car.angle);
  let steer = Math.max(-1, Math.min(1, diff * 3.0));

  let targetSpeed = targetSpeedForCurvature(track, car, car.skill);
  if (car.finished) targetSpeed *= 0.55;
  // Rubber-band against the player: keep the field close, never gift a win.
  const player = race.player;
  if (player && !car.isPlayer && !car.finished) {
    const gapSeconds = (player.totalProgress - car.totalProgress) / 40;
    if (gapSeconds > RACE.rubberBandGapSeconds) {
      targetSpeed *= 1 + RACE.rubberBandStrength;
    } else if (gapSeconds < -RACE.rubberBandGapSeconds) {
      targetSpeed *= 1 - RACE.rubberBandStrength;
    }
  }
  targetSpeed = Math.min(targetSpeed, car.def.topSpeed);

  let throttle = 1;
  let handbrake = false;
  if (car.forwardSpeed > targetSpeed * 1.12) throttle = -1;
  else if (car.forwardSpeed > targetSpeed) throttle = 0;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  // Side-by-side: steer away from a car alongside instead of grinding
  // against it for a whole straight.
  for (const other of race.cars) {
    if (other === car) continue;
    const rx = other.x - car.x;
    const ry = other.y - car.y;
    const along = rx * fx + ry * fy;
    const lateral = rx * px + ry * py;
    if (Math.abs(along) < 45 && Math.abs(lateral) < 38 && Math.abs(lateral) > 4) {
      steer += lateral > 0 ? -0.45 : 0.45;
      steer = Math.max(-1, Math.min(1, steer));
      break;
    }
  }
  // Traffic: overtake a slower car ahead by steering around it, instead of
  // lifting and forming a polite convoy that never separates.
  if (car.passTimer > 0) car.passTimer -= dt;
  for (const other of race.cars) {
    if (other === car) continue;
    const rx = other.x - car.x;
    const ry = other.y - car.y;
    const along = rx * fx + ry * fy;
    const lateral = rx * px + ry * py;
    if (along > 0 && along < 45 && Math.abs(lateral) < 28 && other.forwardSpeed < car.forwardSpeed - 2) {
      if (car.passTimer <= 0) {
        car.passOffset = lateral > 0 ? -55 : 55;
        car.passTimer = 2.5;
      }
      break;
    }
  }
  if (car.passTimer > 0) {
    // Steer toward the passing line; only lift when about to rear-end it.
    const passTarget = target;
    const nx2 = Math.cos(passTarget.angle + Math.PI / 2);
    const ny2 = Math.sin(passTarget.angle + Math.PI / 2);
    const tx2 = passTarget.x + nx2 * (lineOffset + car.passOffset);
    const ty2 = passTarget.y + ny2 * (lineOffset + car.passOffset);
    const diff2 = angleDiff(Math.atan2(ty2 - car.y, tx2 - car.x), car.angle);
    steer = Math.max(-1, Math.min(1, diff2 * 3.0));
  }
  // Drift to rotate through a hairpin the car is arriving too fast for.
  const sharpAhead = maxCurvatureAhead(track, car);
  if (sharpAhead > 0.02 && car.forwardSpeed > targetSpeed * 1.25 && car.forwardSpeed > 20) {
    handbrake = true;
    steer = Math.max(-1, Math.min(1, steer * 1.3));
  }
  const nitro = car.nitro > car.nitroPatience && targetSpeed > car.def.topSpeed * 0.94 && car.forwardSpeed > 20;
  return { throttle, steer, handbrake, nitro };
}
