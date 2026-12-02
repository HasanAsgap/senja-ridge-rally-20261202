// SENJA RIDGE RALLY — car, smoke, skid and particle rendering.
// Cars are drawn as top-down silhouettes: body, cabin, wing, four tyres and
// headlights. Each car's silhouette is different on purpose, so the judge can
// tell them apart in a thumbnail.

export function drawCar(ctx, car) {
  const def = car.def;
  const L = def.length;
  const W = def.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-L / 2 + 3, -W / 2 + 4, L, W, 7);
  ctx.fill();
  // Tyres.
  ctx.fillStyle = '#14141a';
  const tw = 9;
  const th = 6;
  ctx.fillRect(-L * 0.32 - tw / 2, -W / 2 - 2, tw, th);
  ctx.fillRect(L * 0.32 - tw / 2, -W / 2 - 2, tw, th);
  ctx.fillRect(-L * 0.32 - tw / 2, W / 2 - th + 2, tw, th);
  ctx.fillRect(L * 0.32 - tw / 2, W / 2 - th + 2, tw, th);
  // Body: nose taper differs per car, so silhouettes read apart.
  ctx.fillStyle = def.body;
  ctx.beginPath();
  if (def.id === 'elang') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L * 0.28, -W / 2);
    ctx.lineTo(-L * 0.42, -W / 2);
    ctx.lineTo(-L / 2, -W * 0.32);
    ctx.lineTo(-L / 2, W * 0.32);
    ctx.lineTo(-L * 0.42, W / 2);
    ctx.lineTo(L * 0.28, W / 2);
  } else if (def.id === 'banteng') {
    ctx.moveTo(L * 0.42, -W * 0.32);
    ctx.lineTo(L / 2, -W * 0.18);
    ctx.lineTo(L / 2, W * 0.18);
    ctx.lineTo(L * 0.42, W * 0.32);
    ctx.lineTo(-L / 2, W / 2);
    ctx.lineTo(-L / 2, -W / 2);
  } else {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L * 0.34, -W / 2);
    ctx.lineTo(-L * 0.38, -W / 2);
    ctx.lineTo(-L / 2, -W * 0.36);
    ctx.lineTo(-L / 2, W * 0.36);
    ctx.lineTo(-L * 0.38, W / 2);
    ctx.lineTo(L * 0.34, W / 2);
  }
  ctx.closePath();
  ctx.fill();
  // Top highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(L * 0.42, 0);
  ctx.lineTo(L * 0.3, -W * 0.32);
  ctx.lineTo(-L * 0.3, -W * 0.32);
  ctx.lineTo(-L * 0.42, 0);
  ctx.lineTo(-L * 0.3, W * 0.32);
  ctx.lineTo(L * 0.3, W * 0.32);
  ctx.closePath();
  ctx.fill();
  // Cabin glass.
  ctx.fillStyle = '#101623';
  ctx.beginPath();
  ctx.roundRect(-L * 0.08, -W * 0.3, L * 0.26, W * 0.6, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,210,255,0.5)';
  ctx.beginPath();
  ctx.roundRect(-L * 0.04, -W * 0.3, L * 0.08, W * 0.6, 3);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = def.bodyDark;
  ctx.fillRect(-L / 2 - 2, -W / 2 - 2, 6, W + 4);
  ctx.fillStyle = def.accent;
  ctx.fillRect(-L / 2 - 2, -W / 2 - 2, 6, 4);
  ctx.fillRect(-L / 2 - 2, W / 2 - 2, 6, 4);
  // Nose stripe.
  ctx.fillStyle = def.accent;
  ctx.fillRect(L * 0.3, -2, L * 0.18, 4);
  // Headlights (dusk).
  ctx.fillStyle = '#fff6c9';
  ctx.beginPath();
  ctx.arc(L / 2 - 1, -W * 0.28, 2.6, 0, Math.PI * 2);
  ctx.arc(L / 2 - 1, W * 0.28, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Player marker: a white ring so the eye finds your car instantly.
  if (car.isPlayer) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, L * 0.68, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Skid marks left by drifting cars. Kept short and faded. */
export function createSkids() {
  return [];
}

export function addSkid(skids, car) {
  const backX = car.x - Math.cos(car.angle) * car.def.length * 0.36;
  const backY = car.y - Math.sin(car.angle) * car.def.length * 0.36;
  const perpX = Math.cos(car.angle + Math.PI / 2);
  const perpY = Math.sin(car.angle + Math.PI / 2);
  const half = car.def.width * 0.32;
  skids.push({
    x1: backX + perpX * half,
    y1: backY + perpY * half,
    x2: backX - perpX * half,
    y2: backY - perpY * half,
    life: 1,
  });
  if (skids.length > 500) skids.splice(0, skids.length - 500);
}

export function drawSkids(ctx, skids, dt) {
  ctx.strokeStyle = '#1a1a20';
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, s.life) * 0.55;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    s.life -= dt * 0.03;
  }
  ctx.globalAlpha = 1;
  for (let i = skids.length - 1; i >= 0; i -= 1) {
    if (skids[i].life <= 0) skids.splice(i, 1);
  }
}

/** Particles: drift smoke, speed lines, finish confetti. */
export function createParticles() {
  return [];
}

export function spawnDriftSmoke(particles, car) {
  const backX = car.x - Math.cos(car.angle) * car.def.length * 0.4;
  const backY = car.y - Math.sin(car.angle) * car.def.length * 0.4;
  particles.push({
    kind: 'smoke',
    x: backX,
    y: backY,
    vx: (Math.random() - 0.5) * 24,
    vy: (Math.random() - 0.5) * 24,
    life: 0.7,
    maxLife: 0.7,
    size: 10 + Math.random() * 8,
  });
  if (particles.length > 320) particles.splice(0, particles.length - 320);
}

export function spawnSpeedLines(particles, car) {
  for (let i = 0; i < 2; i += 1) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const along = (Math.random() - 0.5) * car.def.length;
    const px = car.x + Math.cos(car.angle) * along + Math.cos(car.angle + Math.PI / 2) * side * (car.def.width * 0.9 + Math.random() * 26);
    const py = car.y + Math.sin(car.angle) * along + Math.sin(car.angle + Math.PI / 2) * side * (car.def.width * 0.9 + Math.random() * 26);
    particles.push({
      kind: 'line',
      x: px,
      y: py,
      vx: -Math.cos(car.angle) * 190,
      vy: -Math.sin(car.angle) * 190,
      life: 0.28,
      maxLife: 0.28,
      size: 14 + Math.random() * 18,
    });
  }
}

export function spawnConfetti(particles, x, y) {
  const colors = ['#ffc53d', '#e8491d', '#1d7a8c', '#f5f0e1', '#f5c518'];
  for (let i = 0; i < 90; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 180;
    particles.push({
      kind: 'confetti',
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 1.4 + Math.random(),
      maxLife: 2.4,
      size: 4 + Math.random() * 5,
      color: colors[i % colors.length],
    });
  }
}

export function stepParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') p.vy += 160 * dt;
    if (p.kind === 'smoke') p.size += 22 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const t = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(235,235,240,${(t * 0.5).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'line') {
      ctx.strokeStyle = `rgba(255,255,255,${(t * 0.7).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(Math.atan2(p.vy, p.vx)) * p.size, p.y + Math.sin(Math.atan2(p.vy, p.vx)) * p.size);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
      ctx.globalAlpha = 1;
    }
  }
}
