// SENJA RIDGE RALLY — staged screenshot scenes.
// Each scene plays a real race forward from a fixed seed with the same
// autopilot the rivals use, then freezes one frame. The screenshots are
// renders of the game's own code, never composited.

import { CARS } from './config.js';
import { TRACKS, gridSlot } from './track-data.js';
import { createCar, stepCarPhysics, applyCollision } from './car-physics.js';
import { createRival, stepRivalAi, maxCurvatureAhead } from './rival-ai.js';
import { createRace, stepRace } from './race-state.js';
import { createSkids, addSkid, createParticles, spawnDriftSmoke, spawnConfetti } from './render-cars.js';

const STEP = 1 / 60;

function buildStagedRace(trackIndex, carIndex, playerSkill, rivalSkillCap, playerPlace = 5) {
  const track = TRACKS[trackIndex];
  const cars = [];
  // Rivals take the other cars in rotation; the player starts at playerPlace
  // (P6 by default; pole for the finish scene so the table shows a win).
  for (let place = 0; place < 6; place += 1) {
    const isPlayer = place === playerPlace;
    const def = isPlayer ? CARS[carIndex] : CARS[(carIndex + place + 1) % CARS.length];
    const grid = gridSlot(track, place);
    const car = createCar(def, track, place, isPlayer, grid);
    if (!isPlayer) {
      createRival(car, 1000 + place * 77 + trackIndex * 13);
      if (rivalSkillCap) car.skill = Math.min(car.skill, rivalSkillCap);
    } else {
      car.skill = playerSkill;
      car.lineOffset = 0;
    }
    cars.push(car);
  }
  const player = cars.find((c) => c.isPlayer);
  const race = createRace(track, cars, player);
  race.state = 'racing';
  race.countdown = 0;
  return { race, track, skids: createSkids(), particles: createParticles() };
}

function playForward(staged, seconds, driftPlayer) {
  const { race, track, skids, particles } = staged;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    for (const car of race.cars) {
      const input = stepRivalAi(car, track, race, STEP);
      // Cover scene: force the player's drift through sharp corners, so the
      // frozen frame shows smoke and skid marks instead of a clean cruise.
      if (driftPlayer && car.isPlayer && maxCurvatureAhead(track, car) > 0.022 && car.forwardSpeed > 22) {
        input.handbrake = true;
      }
      stepCarPhysics(car, input, track, STEP);
      if (car.drifting) {
        addSkid(skids, car);
        if (i % 3 === 0) spawnDriftSmoke(particles, car);
      }
    }
    for (let a = 0; a < race.cars.length; a += 1) {
      for (let b = a + 1; b < race.cars.length; b += 1) {
        applyCollision(race.cars[a], race.cars[b]);
      }
    }
    stepRace(race, STEP);
    if (race.state === 'results') break;
  }
  return staged;
}

function finalizeResults(staged) {
  const { race } = staged;
  for (const car of race.cars) {
    if (!car.finished) {
      car.finished = true;
      const remaining = 3 * race.track.length - car.totalProgress;
      car.finishTime = race.raceTime + Math.max(0, remaining) / 34;
    }
  }
  const ordered = [...race.cars].sort((a, b) => a.finishTime - b.finishTime);
  race.state = 'results';
  race.results = ordered.map((car) => ({
    name: car.name,
    isPlayer: car.isPlayer,
    finishTime: car.finishTime,
    bestLap: car.bestLap,
  }));
  spawnConfetti(staged.particles, race.player.x, race.player.y);
  return staged;
}

/**
 * Stage a named scene and return the frozen world to render.
 * cover: lap 2 hairpin drift, track 1. start: the GO moment, track 1.
 * coast: high-speed sweeper, track 2. finish: crossing the line, track 1.
 */
export function stageShot(name) {
  if (name === 'start') {
    const staged = buildStagedRace(0, 0, 0.97);
    playForward(staged, 1.1);
    staged.race.message = 'GO!';
    staged.race.messageTime = 1;
    return staged;
  }
  if (name === 'coast') {
    const staged = buildStagedRace(1, 1, 0.98);
    playForward(staged, 26);
    return staged;
  }
  if (name === 'finish') {
    // Elang S (carIndex 1) from pole at full skill, rivals capped at 0.90:
    // the table shows the player winning a real race the AI actually drove.
    const staged = buildStagedRace(0, 1, 1.0, 0.90, 0);
    playForward(staged, 400);
    if (staged.race.state !== 'results') finalizeResults(staged);
    return staged;
  }
  // Default: cover. Play until the player is mid-drift in a corner of lap 2
  // or later (at most 120 s), so the frozen frame shows smoke and skid
  // marks with the field already spread out.
  const staged = buildStagedRace(0, 0, 0.97);
  for (let t = 0; t < 120; t += 0.5) {
    playForward(staged, 0.5, true);
    if (staged.race.raceTime > 65 && staged.race.player.drifting && staged.race.player.forwardSpeed > 24) break;
    if (staged.race.state === 'results') break;
  }
  return staged;
}
