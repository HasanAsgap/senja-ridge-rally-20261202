// SENJA RIDGE RALLY — track rendering.
// The whole ground (terrain, road, kerbs, decorations, finish line) is baked
// once into an offscreen canvas per track, so the race loop only draws one
// image. The minimap and the animated sea waves are drawn live.

import { COLORS, TRACK } from './config.js';

const groundCache = new Map();

function pathFromSamples(ctx, samples, close) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x, samples[i].y);
  if (close) ctx.closePath();
}

function speckle(ctx, rng, x0, y0, x1, y1, count, colors) {
  for (let i = 0; i < count; i += 1) {
    const x = x0 + rng() * (x1 - x0);
    const y = y0 + rng() * (y1 - y0);
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.globalAlpha = 0.16 + rng() * 0.2;
    const r = 2 + rng() * 7;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawDecoration(ctx, d) {
  const s = d.size;
  if (d.kind === 'pine') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(d.x + 4, d.y + 5, s * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.pine;
    ctx.beginPath();
    ctx.arc(d.x, d.y, s * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.pineDark;
    ctx.beginPath();
    ctx.arc(d.x - s * 0.14, d.y - s * 0.14, s * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6b3a';
    ctx.beginPath();
    ctx.arc(d.x + s * 0.12, d.y + s * 0.1, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (d.kind === 'palm') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(d.x + 4, d.y + 5, s * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2f7a3d';
    ctx.lineWidth = 4;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + d.seed;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + Math.cos(a) * s * 0.62, d.y + Math.sin(a) * s * 0.62);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5a2e';
    ctx.beginPath();
    ctx.arc(d.x, d.y, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (d.kind === 'rock') {
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, s * 0.6, s * 0.42, d.seed * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d7d88';
    ctx.beginPath();
    ctx.ellipse(d.x - s * 0.12, d.y - s * 0.12, s * 0.3, s * 0.2, d.seed * 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (d.kind === 'building') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(d.x + 4, d.y + 5, s * 1.1, s * 0.85);
    ctx.fillStyle = ['#c96f4a', '#d9a441', '#7a9cc6', '#b5533c'][Math.floor(d.seed * 4)];
    ctx.fillRect(d.x, d.y, s * 1.1, s * 0.85);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(d.x + s * 0.12, d.y + s * 0.12, s * 0.3, s * 0.22);
    ctx.fillRect(d.x + s * 0.62, d.y + s * 0.12, s * 0.3, s * 0.22);
  } else if (d.kind === 'tyres') {
    ctx.fillStyle = '#1c1c22';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(d.x + (i - 1) * 13, d.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3a3a44';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(d.x + (i - 1) * 13, d.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function buildGround(track) {
  const margin = 170;
  const minX = track.bounds.minX - margin;
  const minY = track.bounds.minY - margin;
  const w = track.bounds.maxX - track.bounds.minX + margin * 2;
  const h = track.bounds.maxY - track.bounds.minY + margin * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  const ctx = canvas.getContext('2d');
  ctx.translate(-minX, -minY);
  const rng = mulberry(track.seed + 99);

  // Base terrain.
  if (track.id === 'pantai-karang') {
    ctx.fillStyle = COLORS.sand;
    ctx.fillRect(minX, minY, w, h);
    // Sea to the east, beyond the track.
    ctx.fillStyle = COLORS.sea;
    ctx.fillRect(1230, minY, w, h);
    ctx.fillStyle = COLORS.seaDeep;
    ctx.fillRect(1300, minY, w, h);
    speckle(ctx, rng, minX, minY, 1230, minY + h, 500, ['#c9a06a', '#e8c795', '#b98f56']);
    // Beach edge along the sea.
    ctx.fillStyle = '#efe0bb';
    ctx.fillRect(1216, minY, 16, h);
  } else {
    ctx.fillStyle = COLORS.grassDry;
    ctx.fillRect(minX, minY, w, h);
    speckle(ctx, rng, minX, minY, minX + w, minY + h, 900, [COLORS.grassDryDark, '#9a8a4a', '#6f6130']);
  }

  const samples = track.samples;
  // Gravel shoulder, then asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  pathFromSamples(ctx, samples, true);
  ctx.strokeStyle = COLORS.gravel;
  ctx.lineWidth = (TRACK.roadHalfWidth + TRACK.shoulderWidth) * 2;
  ctx.stroke();
  // Dirt shortcut (track 2) goes under the asphalt: where it joins the main
  // road the asphalt wins, so it reads as a road, not a brown bridge.
  if (track.shortcut) {
    ctx.beginPath();
    ctx.moveTo(track.shortcut.samples[0].x, track.shortcut.samples[0].y);
    for (const s of track.shortcut.samples) ctx.lineTo(s.x, s.y);
    ctx.strokeStyle = '#b98d54';
    ctx.lineWidth = TRACK.roadHalfWidth * 1.7;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(track.shortcut.samples[0].x, track.shortcut.samples[0].y);
    for (const s of track.shortcut.samples) ctx.lineTo(s.x, s.y);
    ctx.strokeStyle = '#a87c46';
    ctx.lineWidth = TRACK.roadHalfWidth * 1.7;
    ctx.setLineDash([18, 22]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  pathFromSamples(ctx, samples, true);
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK.roadHalfWidth * 2;
  ctx.stroke();
  // Edge lines.
  pathFromSamples(ctx, samples, true);
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Centre dashes.
  pathFromSamples(ctx, samples, true);
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs on the sharp corners: alternating red/white blocks on the outside.
  for (let i = 0; i < samples.length; i += 6) {
    const s = samples[i];
    if (Math.abs(s.curvature) < 0.0035) continue;
    const side = s.curvature > 0 ? 1 : -1;
    const nx = Math.cos(s.angle + (Math.PI / 2) * side);
    const ny = Math.sin(s.angle + (Math.PI / 2) * side);
    ctx.fillStyle = Math.floor(i / 6) % 2 === 0 ? COLORS.kerbRed : COLORS.kerbWhite;
    ctx.save();
    ctx.translate(s.x + nx * (TRACK.roadHalfWidth + 6), s.y + ny * (TRACK.roadHalfWidth + 6));
    ctx.rotate(s.angle);
    ctx.fillRect(-9, -8, 18, 16);
    ctx.restore();
  }
  // Decorations.
  for (const d of track.decorations) drawDecoration(ctx, d);
  // Finish line: a chequered band across the road at sample 0.
  const s0 = samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  const cols = 8;
  const rows = 2;
  const cw = (TRACK.roadHalfWidth * 2) / cols;
  const ch = 9;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? COLORS.finishWhite : COLORS.finishBlack;
      ctx.fillRect(-TRACK.roadHalfWidth + c * cw, -ch + r * ch, cw, ch);
    }
  }
  // Gantry posts at the road edges.
  ctx.fillStyle = '#22222a';
  ctx.fillRect(-TRACK.roadHalfWidth - 8, -14, 8, 28);
  ctx.fillRect(TRACK.roadHalfWidth, -14, 8, 28);
  ctx.restore();
  return { canvas, offsetX: minX, offsetY: minY };
}

export function getGround(track) {
  if (!groundCache.has(track.id)) groundCache.set(track.id, buildGround(track));
  return groundCache.get(track.id);
}

/** Draw the baked ground image under the current camera transform. */
export function drawGround(ctx, track) {
  const g = getGround(track);
  ctx.drawImage(g.canvas, g.offsetX, g.offsetY);
}

/** Animated wave lines in the sea (coast track only), in world space. */
export function drawSeaWaves(ctx, track, time) {
  if (track.id !== 'pantai-karang') return;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 3; row += 1) {
    const xBase = 1260 + row * 46;
    ctx.beginPath();
    for (let y = track.bounds.minY; y <= track.bounds.maxY; y += 26) {
      const x = xBase + Math.sin(y * 0.02 + time * 1.4 + row * 2) * 8;
      if (y === track.bounds.minY) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Minimap: the track shape with one dot per car. */
export function drawMinimap(ctx, track, cars, rect) {
  const { minX, minY, maxX, maxY } = track.bounds;
  const scale = Math.min(rect.w / (maxX - minX), rect.h / (maxY - minY));
  const ox = rect.x + (rect.w - (maxX - minX) * scale) / 2;
  const oy = rect.y + (rect.h - (maxY - minY) * scale) / 2;
  ctx.fillStyle = 'rgba(16, 12, 28, 0.93)';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  const px = (x) => ox + (x - minX) * scale;
  const py = (y) => oy + (y - minY) * scale;
  ctx.beginPath();
  ctx.moveTo(px(track.samples[0].x), py(track.samples[0].y));
  for (let i = 4; i < track.samples.length; i += 4) {
    ctx.lineTo(px(track.samples[i].x), py(track.samples[i].y));
  }
  ctx.closePath();
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#3a3a44';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (track.shortcut) {
    ctx.beginPath();
    ctx.moveTo(px(track.shortcut.samples[0].x), py(track.shortcut.samples[0].y));
    for (const s of track.shortcut.samples) ctx.lineTo(px(s.x), py(s.y));
    ctx.strokeStyle = '#b98d54';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.def.body;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}
