// SENJA RIDGE RALLY — HUD, menus and results screens.
// Everything is drawn on the same canvas, so a screenshot always captures
// the whole game. HUD text stays big (>=22px) and off the road.

import { COLORS, VIEW, CARS } from './config.js';
import { formatTime, formatGap } from './race-state.js';
import { drawMinimap } from './render-track.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || COLORS.hudText;
  ctx.font = `${weight || 700} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Live race HUD: position, lap, speed, nitro, times, minimap, messages. */
export function drawHud(ctx, race, player, track) {
  const lap = player.finished ? 3 : player.lap;
  // Top-left: position + lap.
  panel(ctx, 16, 14, 250, 104);
  text(ctx, `POS ${player.position}/6`, 32, 48, 40, COLORS.hudAccent, 'left', 800);
  text(ctx, `LAP ${lap}/3`, 32, 92, 28, COLORS.hudText, 'left', 700);
  // Top-right: speed + nitro.
  panel(ctx, VIEW.width - 266, 14, 250, 104);
  const kmh = Math.round(Math.abs(player.forwardSpeed) * 3.6);
  text(ctx, String(kmh), VIEW.width - 66, 52, 56, COLORS.hudText, 'right', 800);
  text(ctx, 'km/h', VIEW.width - 32, 84, 20, COLORS.hudText, 'right', 600);
  text(ctx, 'NITRO', VIEW.width - 250, 84, 18, COLORS.hudAccent, 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 250, 98, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.nitroTime > 0 ? '#ffdf5e' : COLORS.hudAccent;
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 250, 98, 150 * (player.nitro / 100), 10, 5);
  ctx.fill();
  // Bottom-left: lap times.
  panel(ctx, 16, VIEW.height - 118, 300, 102);
  const currentLap = race.raceTime - player.lapStartTime;
  text(ctx, `LAP  ${formatTime(currentLap)}`, 32, VIEW.height - 88, 22, COLORS.hudText, 'left', 600);
  text(ctx, `BEST ${formatTime(player.bestLap)}`, 32, VIEW.height - 56, 22, COLORS.hudText, 'left', 600);
  text(ctx, `LAST ${formatTime(player.lastLap)}`, 32, VIEW.height - 28, 22, COLORS.hudText, 'left', 600);
  // Bottom-right: minimap.
  drawMinimap(ctx, track, race.cars, { x: VIEW.width - 266, y: VIEW.height - 176, w: 250, h: 160 });
  // Centre message (countdown, FINAL LAP, FINISH!).
  if (race.message && race.messageTime > 0) {
    const alpha = Math.min(1, race.messageTime);
    ctx.globalAlpha = alpha;
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(10,6,20,0.85)';
    ctx.strokeText(race.message, VIEW.width / 2, 150);
    ctx.fillStyle = COLORS.hudAccent;
    ctx.fillText(race.message, VIEW.width / 2, 150);
    ctx.globalAlpha = 1;
  }
  // Gap to the car ahead.
  if (player.position > 1 && player.gapAhead !== null) {
    text(ctx, `GAP ${formatGap(player.gapAhead)}`, 32, 140, 22, COLORS.hudText, 'left', 600);
  }
}

/** Countdown lights: three red lamps, then green GO. */
export function drawCountdownLights(ctx, secondsLeft) {
  const cx = VIEW.width / 2;
  const cy = 300;
  const lit = secondsLeft > 2 ? 0 : secondsLeft > 1 ? 1 : secondsLeft > 0 ? 2 : 3;
  for (let i = 0; i < 3; i += 1) {
    const x = cx - 90 + i * 90;
    ctx.fillStyle = i < lit ? '#ff3b30' : 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(x, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  if (lit === 3) {
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10,6,20,0.85)';
    ctx.strokeText('GO!', cx, cy + 130);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('GO!', cx, cy + 130);
  }
}

// ---- Menus: layout is shared with main.js for click hit-testing. ----

export function menuLayout() {
  return {
    trackCards: [
      { x: VIEW.width / 2 - 330, y: 218, w: 310, h: 132 },
      { x: VIEW.width / 2 + 20, y: 218, w: 310, h: 132 },
    ],
    carCards: [
      { x: VIEW.width / 2 - 390, y: 400, w: 240, h: 150 },
      { x: VIEW.width / 2 - 120, y: 400, w: 240, h: 150 },
      { x: VIEW.width / 2 + 150, y: 400, w: 240, h: 150 },
    ],
    startButton: { x: VIEW.width / 2 - 170, y: 606, w: 340, h: 66 },
  };
}

export function drawTitleMenu(ctx, selection, tracks) {
  ctx.fillStyle = '#221239';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Dusk band.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#2b1a3e');
  grad.addColorStop(0.55, '#7a3b4d');
  grad.addColorStop(1, '#e8734a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, 190);
  text(ctx, 'SENJA RIDGE RALLY', VIEW.width / 2, 92, 66, '#fdf6e3', 'center', 800);
  text(ctx, 'Balapan senja — 3 lap, 6 mobil, 2 trek', VIEW.width / 2, 152, 24, '#ffd9a8', 'center', 600);
  text(ctx, 'PILIH TREK', VIEW.width / 2, 196, 20, COLORS.hudAccent, 'center', 700);
  const layout = menuLayout();
  tracks.forEach((track, i) => {
    const r = layout.trackCards[i];
    const selected = selection.trackIndex === i;
    ctx.fillStyle = selected ? 'rgba(255,197,61,0.22)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.hudAccent : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    text(ctx, track.name, r.x + r.w / 2, r.y + 36, 28, '#fdf6e3', 'center', 800);
    text(ctx, track.tagline, r.x + r.w / 2, r.y + 76, 18, '#ffd9a8', 'center', 600);
    // Mini track shape.
    ctx.strokeStyle = '#f2ead8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const s = track.samples;
    const minX = Math.min(...s.map((p) => p.x));
    const maxX = Math.max(...s.map((p) => p.x));
    const minY = Math.min(...s.map((p) => p.y));
    const maxY = Math.max(...s.map((p) => p.y));
    const sc = Math.min(120 / (maxX - minX), 44 / (maxY - minY));
    const ox = r.x + r.w / 2 - ((maxX - minX) * sc) / 2;
    const oy = r.y + 108 - ((maxY - minY) * sc) / 2;
    s.forEach((p, k) => {
      const x = ox + (p.x - minX) * sc;
      const y = oy + (p.y - minY) * sc;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  });
  text(ctx, 'PILIH MOBIL  (tombol 1-2-3)', VIEW.width / 2, 382, 20, COLORS.hudAccent, 'center', 700);
  CARS.forEach((car, i) => {
    const r = layout.carCards[i];
    const selected = selection.carIndex === i;
    ctx.fillStyle = selected ? 'rgba(255,197,61,0.22)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? COLORS.hudAccent : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    // Car silhouette, drawn top-down, nose up.
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + 52);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = car.body;
    ctx.beginPath();
    ctx.roundRect(-14, -30, 28, 60, 8);
    ctx.fill();
    ctx.fillStyle = '#101623';
    ctx.beginPath();
    ctx.roundRect(-9, -8, 18, 20, 4);
    ctx.fill();
    ctx.fillStyle = car.accent;
    ctx.fillRect(-14, 22, 28, 5);
    ctx.restore();
    text(ctx, car.name, r.x + r.w / 2, r.y + 112, 22, '#fdf6e3', 'center', 800);
    text(ctx, car.tagline, r.x + r.w / 2, r.y + 136, 15, '#ffd9a8', 'center', 600);
  });
  const b = layout.startButton;
  ctx.fillStyle = '#e8491d';
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  text(ctx, 'START  ▶', b.x + b.w / 2, b.y + b.h / 2, 30, '#ffffff', 'center', 800);
  text(
    ctx,
    'W/↑ gas   S/↓ rem   A D setir   SPASI drift   SHIFT nitro   P jeda   M bisu',
    VIEW.width / 2, 716, 18, 'rgba(253,246,227,0.75)', 'center', 600,
  );
}

export function pauseLayout() {
  return {
    resume: { x: VIEW.width / 2 - 160, y: 330, w: 320, h: 56 },
    restart: { x: VIEW.width / 2 - 160, y: 400, w: 320, h: 56 },
    menu: { x: VIEW.width / 2 - 160, y: 470, w: 320, h: 56 },
  };
}

export function drawPauseMenu(ctx) {
  ctx.fillStyle = 'rgba(10,6,20,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'JEDA', VIEW.width / 2, 250, 56, '#fdf6e3', 'center', 800);
  const layout = pauseLayout();
  const buttons = [
    ['resume', 'LANJUTKAN  (P)'],
    ['restart', 'ULANG BALAPAN  (R)'],
    ['menu', 'MENU UTAMA  (Esc)'],
  ];
  for (const [key, label] of buttons) {
    const r = layout[key];
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2, 22, '#fdf6e3', 'center', 700);
  }
}

export function resultsLayout() {
  return {
    again: { x: VIEW.width / 2 - 330, y: 640, w: 300, h: 60 },
    change: { x: VIEW.width / 2 + 30, y: 640, w: 300, h: 60 },
  };
}

export function drawResultsTable(ctx, race) {
  ctx.fillStyle = 'rgba(10,6,20,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const playerResult = race.results.find((r) => r.isPlayer);
  const playerPlace = race.results.indexOf(playerResult) + 1;
  text(ctx, playerPlace === 1 ? 'MENANG!' : `FINISH — POS ${playerPlace}/6`, VIEW.width / 2, 100, 52, COLORS.hudAccent, 'center', 800);
  text(ctx, race.track.name, VIEW.width / 2, 148, 24, '#ffd9a8', 'center', 600);
  const x0 = VIEW.width / 2 - 360;
  const y0 = 200;
  panel(ctx, x0, y0, 720, 400);
  text(ctx, 'POS', x0 + 30, y0 + 30, 20, COLORS.hudAccent, 'left', 700);
  text(ctx, 'MOBIL', x0 + 110, y0 + 30, 20, COLORS.hudAccent, 'left', 700);
  text(ctx, 'WAKTU', x0 + 470, y0 + 30, 20, COLORS.hudAccent, 'left', 700);
  text(ctx, 'BEST LAP', x0 + 600, y0 + 30, 20, COLORS.hudAccent, 'left', 700);
  race.results.forEach((r, i) => {
    const y = y0 + 72 + i * 52;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,197,61,0.18)';
      ctx.fillRect(x0 + 12, y - 24, 696, 46);
    }
    text(ctx, String(i + 1), x0 + 30, y, 26, r.isPlayer ? COLORS.hudAccent : '#fdf6e3', 'left', 800);
    text(ctx, r.name + (r.isPlayer ? '  (KAMU)' : ''), x0 + 110, y, 24, '#fdf6e3', 'left', 700);
    text(ctx, formatTime(r.finishTime), x0 + 470, y, 24, '#fdf6e3', 'left', 700);
    text(ctx, formatTime(r.bestLap), x0 + 600, y, 24, '#fdf6e3', 'left', 700);
  });
  const layout = resultsLayout();
  ctx.fillStyle = '#e8491d';
  ctx.beginPath();
  ctx.roundRect(layout.again.x, layout.again.y, layout.again.w, layout.again.h, 10);
  ctx.fill();
  text(ctx, 'BALAP LAGI  (R)', layout.again.x + layout.again.w / 2, layout.again.y + 30, 22, '#fff', 'center', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(layout.change.x, layout.change.y, layout.change.w, layout.change.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'GANTI TREK / MOBIL', layout.change.x + layout.change.w / 2, layout.change.y + 30, 22, '#fdf6e3', 'center', 700);
}
