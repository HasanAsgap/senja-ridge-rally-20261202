// SENJA RIDGE RALLY — main loop and screen flow.
// Screens: menu -> countdown -> racing -> (pause) -> results.
// With ?shot=<name> in the URL the game stages one frozen scene instead,
// so screenshots are renders of the real game.

import { VIEW, CARS, CAMERA, RACE, COLORS } from './config.js';
import { TRACKS, gridSlot } from './track-data.js';
import { createCar, stepCarPhysics, applyCollision, speedKmh } from './car-physics.js';
import { createRival, stepRivalAi } from './rival-ai.js';
import { createRace, stepRace } from './race-state.js';
import { createInput, drivingInput, hitRect } from './input.js';
import { drawGround, drawSeaWaves, drawMinimap } from './render-track.js';
import {
  drawCar,
  createSkids,
  addSkid,
  drawSkids,
  createParticles,
  spawnDriftSmoke,
  spawnSpeedLines,
  spawnConfetti,
  stepParticles,
  drawParticles,
} from './render-cars.js';
import {
  drawHud,
  drawCountdownLights,
  drawTitleMenu,
  menuLayout,
  drawPauseMenu,
  pauseLayout,
  drawResultsTable,
  resultsLayout,
} from './render-hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = createInput();
input.attach(canvas);
const audio = createAudio();
const skids = createSkids();
const particles = createParticles();

let screen = 'menu';
let selection = { trackIndex: 0, carIndex: 0 };
let track = TRACKS[0];
let race = null;
let camera = { x: 0, y: 0, scale: 1, shake: 0 };
let lastTime = 0;
let lastCountdownSecond = 4;
let playerFinishedShown = false;
let skidSoundTimer = 0;
let prevNitroTime = 0;
let musicStarted = false;

function buildRace() {
  track = TRACKS[selection.trackIndex];
  const cars = [];
  for (let place = 0; place < RACE.cars; place += 1) {
    const isPlayer = place === RACE.cars - 1;
    const def = isPlayer ? CARS[selection.carIndex] : CARS[(selection.carIndex + place + 1) % CARS.length];
    const grid = gridSlot(track, place);
    const car = createCar(def, track, place, isPlayer, grid);
    if (!isPlayer) createRival(car, 1000 + place * 77 + selection.trackIndex * 13);
    cars.push(car);
  }
  const player = cars.find((c) => c.isPlayer);
  player.shortcutAllowed = true;
  race = createRace(track, cars, player);
  skids.length = 0;
  particles.length = 0;
  camera.x = player.x;
  camera.y = player.y;
  camera.scale = VIEW.height / CAMERA.viewHeightSlow;
  playerFinishedShown = false;
  prevNitroTime = 0;
}

function startRace() {
  buildRace();
  screen = 'countdown';
  race.countdown = RACE.countdownSeconds;
  lastCountdownSecond = RACE.countdownSeconds + 1;
  audio.unlock();
  audio.stopMenuMusic();
  audio.playClick();
}

function updateCamera(dt) {
  const player = race.player;
  const speedFactor = Math.min(1, Math.abs(player.forwardSpeed) / player.def.topSpeed);
  const viewHeight = CAMERA.viewHeightSlow + (CAMERA.viewHeightFast - CAMERA.viewHeightSlow) * speedFactor;
  const targetScale = VIEW.height / viewHeight;
  camera.scale += (targetScale - camera.scale) * Math.min(1, 3 * dt);
  const lookX = player.x + Math.cos(player.angle) * player.forwardSpeed * CAMERA.lookAheadSeconds;
  const lookY = player.y + Math.sin(player.angle) * player.forwardSpeed * CAMERA.lookAheadSeconds;
  camera.x += (lookX - camera.x) * Math.min(1, 5 * dt);
  camera.y += (lookY - camera.y) * Math.min(1, 5 * dt);
  camera.shake = Math.max(0, camera.shake - dt * 22);
}

function drawWorld(time) {
  // Fill the whole frame with the terrain base colour first: outside the
  // baked ground image there is no void, only more terrain.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = track.id === 'pantai-karang' ? COLORS.sand : COLORS.grassDry;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake : 0;
  ctx.setTransform(
    camera.scale, 0, 0, camera.scale,
    VIEW.width / 2 - camera.x * camera.scale + shakeX,
    VIEW.height / 2 - camera.y * camera.scale + shakeY,
  );
  drawGround(ctx, track);
  drawSeaWaves(ctx, track, time);
  drawSkids(ctx, skids, 1 / 60);
  for (const car of race.cars) {
    if (!car.isPlayer) drawCar(ctx, car);
  }
  drawCar(ctx, race.player);
  drawParticles(ctx, particles);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function handleMenuClicks() {
  const layout = menuLayout();
  for (const click of input.takeClicks()) {
    audio.unlock();
    if (!musicStarted) {
      audio.startMenuMusic();
      musicStarted = true;
    }
    let handled = false;
    layout.trackCards.forEach((r, i) => {
      if (hitRect(click.x, click.y, r)) {
        selection.trackIndex = i;
        audio.playClick();
        handled = true;
      }
    });
    layout.carCards.forEach((r, i) => {
      if (hitRect(click.x, click.y, r)) {
        selection.carIndex = i;
        audio.playClick();
        handled = true;
      }
    });
    if (!handled && hitRect(click.x, click.y, layout.startButton)) startRace();
  }
  if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) {
    selection.trackIndex = (selection.trackIndex + 1) % TRACKS.length;
  }
  if (input.wasPressed('Digit1')) selection.carIndex = 0;
  if (input.wasPressed('Digit2')) selection.carIndex = 1;
  if (input.wasPressed('Digit3')) selection.carIndex = 2;
  if (input.wasPressed('Enter')) startRace();
}

function handlePauseClicks() {
  const layout = pauseLayout();
  for (const click of input.takeClicks()) {
    if (hitRect(click.x, click.y, layout.resume)) {
      screen = 'racing';
      audio.playClick();
    } else if (hitRect(click.x, click.y, layout.restart)) {
      startRace();
    } else if (hitRect(click.x, click.y, layout.menu)) {
      screen = 'menu';
      audio.engineOff();
      audio.playClick();
    }
  }
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) screen = 'racing';
  if (input.wasPressed('KeyR')) startRace();
}

function handleResultsClicks() {
  const layout = resultsLayout();
  for (const click of input.takeClicks()) {
    if (hitRect(click.x, click.y, layout.again)) startRace();
    else if (hitRect(click.x, click.y, layout.change)) {
      screen = 'menu';
      audio.playClick();
    }
  }
  if (input.wasPressed('KeyR')) startRace();
  if (input.wasPressed('Escape')) screen = 'menu';
}

function step(dt, time) {
  if (input.wasPressed('KeyM')) {
    audio.setMuted(input.toggleMute());
  }
  if (screen === 'menu') {
    handleMenuClicks();
    drawTitleMenu(ctx, selection, TRACKS);
  } else if (screen === 'countdown') {
    race.countdown -= dt;
    const whole = Math.ceil(race.countdown);
    if (whole !== lastCountdownSecond && whole > 0) {
      audio.playCountdown(false);
      lastCountdownSecond = whole;
    }
    if (race.countdown <= 0) {
      screen = 'racing';
      race.state = 'racing';
      race.message = 'GO!';
      race.messageTime = 1;
      audio.playCountdown(true);
    }
    updateCamera(dt);
    drawWorld(time);
    drawHud(ctx, race, race.player, track);
    drawCountdownLights(ctx, Math.max(0, race.countdown));
  } else if (screen === 'racing') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      screen = 'paused';
      audio.engineOff();
    } else if (input.wasPressed('KeyR')) {
      startRace();
    } else {
      const playerInput = drivingInput(input);
      for (const car of race.cars) {
        const carInput = car.isPlayer ? playerInput : stepRivalAi(car, track, race, dt);
        stepCarPhysics(car, carInput, track, dt);
        if (car.drifting) {
          addSkid(skids, car);
          if (Math.random() < 0.6) spawnDriftSmoke(particles, car);
        }
        if (car.nitroTime > 0) spawnSpeedLines(particles, car);
      }
      for (let a = 0; a < race.cars.length; a += 1) {
        for (let b = a + 1; b < race.cars.length; b += 1) {
          if (applyCollision(race.cars[a], race.cars[b])) {
            if (race.cars[a].isPlayer || race.cars[b].isPlayer) {
              camera.shake = CAMERA.shakeOnHit;
              audio.playHit();
            }
          }
        }
      }
      stepRace(race, dt);
      stepParticles(particles, dt);
      const player = race.player;
      if (player.nitroTime > 0 && prevNitroTime <= 0) audio.playNitro();
      prevNitroTime = player.nitroTime;
      audio.setEngineRpm(Math.abs(player.forwardSpeed) / player.def.topSpeed, player.drifting);
      skidSoundTimer -= dt;
      if (player.drifting && skidSoundTimer <= 0) {
        audio.playSkid();
        skidSoundTimer = 0.28;
      }
      if (player.finished && !playerFinishedShown) {
        playerFinishedShown = true;
        audio.playFinish();
        spawnConfetti(particles, player.x, player.y);
      }
      if (player.drifting) camera.shake = Math.max(camera.shake, CAMERA.shakeOnDrift);
      updateCamera(dt);
      drawWorld(time);
      drawHud(ctx, race, player, track);
      if (race.state === 'results') screen = 'results';
    }
    if (screen === 'paused') {
      drawWorld(time);
      drawPauseMenu(ctx);
    }
  } else if (screen === 'paused') {
    handlePauseClicks();
    drawWorld(time);
    drawPauseMenu(ctx);
  } else if (screen === 'results') {
    stepParticles(particles, dt);
    updateCamera(dt);
    drawWorld(time);
    drawResultsTable(ctx, race);
    handleResultsClicks();
  }
  input.endFrame();
}

function loop(time) {
  const dt = Math.min(0.05, Math.max(0.001, (time - lastTime) / 1000 || 0.016));
  lastTime = time;
  step(dt, time / 1000);
  requestAnimationFrame(loop);
}

// Screenshot mode: stage one frozen scene and render it once.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot);
  race = staged.race;
  track = staged.track;
  skids.push(...staged.skids);
  particles.push(...staged.particles);
  const player = race.player;
  camera.x = player.x;
  camera.y = player.y;
  camera.scale = VIEW.height / 660;
  drawWorld(1.2);
  if (race.state === 'results') {
    drawResultsTable(ctx, race);
  } else {
    drawHud(ctx, race, player, track);
  }
  document.title = `SENJA RIDGE RALLY — shot ${shot}`;
} else {
  buildRace();
  screen = 'menu';
  requestAnimationFrame(loop);
}
