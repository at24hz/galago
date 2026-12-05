import { GAME_H, GAME_W, Vec2 } from './types';

/** Catmull-Rom spline sampler with uniform arc-length resampling for silky constant-speed flight */
export function buildSmoothPath(controlPoints: Vec2[], samplesPerSegment = 18): Vec2[] {
  if (controlPoints.length < 2) return controlPoints.slice();

  const raw: Vec2[] = [];
  const pts = [
    controlPoints[0],
    ...controlPoints,
    controlPoints[controlPoints.length - 1],
  ];

  for (let i = 1; i < pts.length - 2; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2];

    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      raw.push({ x, y });
    }
  }
  raw.push(controlPoints[controlPoints.length - 1]);

  // Resample by arc length so pathSpeed corresponds directly to pixels/sec
  const cumLen: number[] = [0];
  for (let i = 1; i < raw.length; i++) {
    const d = Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    cumLen.push(cumLen[i - 1] + d);
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen < 1) return raw;

  const spacing = 4; // 4 logical px per sample
  const steps = Math.max(8, Math.round(totalLen / spacing));
  const uniform: Vec2[] = [];
  let cursor = 0;

  for (let k = 0; k <= steps; k++) {
    const targetDist = (k / steps) * totalLen;
    while (cursor < cumLen.length - 2 && cumLen[cursor + 1] < targetDist) {
      cursor++;
    }
    const segLen = Math.max(0.0001, cumLen[cursor + 1] - cumLen[cursor]);
    const frac = (targetDist - cumLen[cursor]) / segLen;
    uniform.push({
      x: raw[cursor].x + (raw[cursor + 1].x - raw[cursor].x) * frac,
      y: raw[cursor].y + (raw[cursor + 1].y - raw[cursor].y) * frac,
    });
  }

  return uniform;
}

export function evaluatePath(path: Vec2[], progressPx: number): {
  x: number;
  y: number;
  angle: number;
  done: boolean;
} {
  if (path.length === 0) {
    return { x: 0, y: 0, angle: 0, done: true };
  }
  if (path.length === 1) {
    return { x: path[0].x, y: path[0].y, angle: 0, done: true };
  }

  const spacing = 4;
  const maxIndex = path.length - 1;
  const fIdx = progressPx / spacing;

  if (fIdx >= maxIndex) {
    const last = path[maxIndex];
    const prev = path[maxIndex - 1];
    return {
      x: last.x,
      y: last.y,
      angle: Math.atan2(last.y - prev.y, last.x - prev.x) + Math.PI / 2,
      done: true,
    };
  }

  const idx = Math.max(0, Math.floor(fIdx));
  const frac = fIdx - idx;
  const p0 = path[idx];
  const p1 = path[Math.min(maxIndex, idx + 1)];
  const x = p0.x + (p1.x - p0.x) * frac;
  const y = p0.y + (p1.y - p0.y) * frac;

  const lookAhead = path[Math.min(maxIndex, idx + 2)];
  const dx = lookAhead.x - p0.x;
  const dy = lookAhead.y - p0.y;
  const angle = Math.hypot(dx, dy) > 0.01 ? Math.atan2(dy, dx) + Math.PI / 2 : 0;

  return { x, y, angle, done: false };
}

/** 5 Classic Galaga Stage Entry Wave Choreographies */
export function buildEntryPath(wave: number, side: -1 | 1, dest: Vec2): Vec2[] {
  const cx = GAME_W / 2;

  if (wave === 0) {
    // Wave 1: Top-center twin streams curving out and looping up into formation
    return buildSmoothPath([
      { x: cx + side * 22, y: -24 },
      { x: cx + side * 44, y: 110 },
      { x: cx + side * 128, y: 240 },
      { x: cx + side * 96, y: 318 },
      { x: cx + side * 20, y: 274 },
      { x: cx - side * 16, y: 196 },
      dest,
    ]);
  }

  if (wave === 1) {
    // Wave 2: Bottom-left sweeping dramatic center loop (Bosses + Butterflies)
    return buildSmoothPath([
      { x: -24, y: 372 },
      { x: 96, y: 342 },
      { x: 186, y: 270 },
      { x: 152, y: 204 },
      { x: 76, y: 244 },
      { x: 108, y: 312 },
      { x: 196, y: 222 },
      dest,
    ]);
  }

  if (wave === 2) {
    // Wave 3: Bottom-right mirrored sweeping center loop
    return buildSmoothPath([
      { x: GAME_W + 24, y: 372 },
      { x: GAME_W - 96, y: 342 },
      { x: GAME_W - 186, y: 270 },
      { x: GAME_W - 152, y: 204 },
      { x: GAME_W - 76, y: 244 },
      { x: GAME_W - 108, y: 312 },
      { x: GAME_W - 196, y: 222 },
      dest,
    ]);
  }

  if (wave === 3) {
    // Wave 4: Top-right swooping arc into formation
    return buildSmoothPath([
      { x: GAME_W - 44, y: -26 },
      { x: GAME_W - 64, y: 120 },
      { x: GAME_W - 150, y: 240 },
      { x: GAME_W - 72, y: 296 },
      { x: GAME_W - 36, y: 210 },
      dest,
    ]);
  }

  // Wave 5: Top-left swooping arc into formation
  return buildSmoothPath([
    { x: 44, y: -26 },
    { x: 64, y: 120 },
    { x: 150, y: 240 },
    { x: 72, y: 296 },
    { x: 36, y: 210 },
    dest,
  ]);
}

/** Bee diving arc (loops out, aims near player, curls across bottom) */
export function buildBeeDivePath(start: Vec2, playerX: number): Vec2[] {
  const dir = start.x < GAME_W / 2 ? -1 : 1;
  const aimX = Math.max(36, Math.min(GAME_W - 36, playerX + (Math.random() - 0.5) * 44));
  return buildSmoothPath([
    start,
    { x: start.x + dir * 32, y: start.y - 26 },
    { x: start.x + dir * 56, y: start.y + 38 },
    { x: (start.x + aimX) * 0.5 - dir * 36, y: 265 },
    { x: aimX, y: 392 },
    { x: aimX - dir * 64, y: 438 },
    { x: aimX - dir * 104, y: 370 },
    { x: start.x, y: 240 },
    { x: start.x, y: start.y },
  ]);
}

/** Butterfly sinuous S-curve dive exiting bottom and looping back from top */
export function buildButterflyDivePath(start: Vec2, playerX: number): Vec2[] {
  const dir = start.x < GAME_W / 2 ? -1 : 1;
  const aimX = Math.max(34, Math.min(GAME_W - 34, playerX));
  return buildSmoothPath([
    start,
    { x: start.x + dir * 28, y: start.y - 24 },
    { x: start.x + dir * 52, y: start.y + 42 },
    { x: start.x - dir * 48, y: 240 },
    { x: aimX + dir * 36, y: 340 },
    { x: aimX, y: GAME_H + 34 },
  ]);
}

/** Boss Galaga swooping escort attack exiting bottom */
export function buildBossDivePath(start: Vec2, playerX: number): Vec2[] {
  const dir = start.x < GAME_W / 2 ? -1 : 1;
  const aimX = Math.max(52, Math.min(GAME_W - 52, playerX));
  return buildSmoothPath([
    start,
    { x: start.x + dir * 26, y: start.y - 28 },
    { x: start.x + dir * 64, y: start.y + 32 },
    { x: (start.x + aimX) * 0.5 + dir * 42, y: 220 },
    { x: aimX - dir * 38, y: 325 },
    { x: aimX, y: GAME_H + 38 },
  ]);
}

/** Boss Galaga Tractor Beam approach path to lower-mid hover zone */
export function buildTractorApproachPath(start: Vec2, targetX: number): Vec2[] {
  const dir = start.x < targetX ? 1 : -1;
  return buildSmoothPath([
    start,
    { x: start.x - dir * 26, y: start.y - 22 },
    { x: start.x + dir * 42, y: start.y + 44 },
    { x: (start.x + targetX) * 0.5, y: 210 },
    { x: targetX, y: 274 },
  ]);
}

/** Challenging Stage 5 Choreographed Fly-Through Waves */
export function buildChallengePath(stageIdx: number, wave: number, side: -1 | 1): Vec2[] {
  const pattern = (stageIdx + wave) % 5;
  const cx = GAME_W / 2;

  if (pattern === 0) {
    // Classic sweeping figure-8 loop across mid-screen
    return buildSmoothPath([
      { x: cx + side * 140, y: -24 },
      { x: cx + side * 65, y: 120 },
      { x: cx - side * 115, y: 245 },
      { x: cx - side * 95, y: 335 },
      { x: cx + side * 25, y: 295 },
      { x: cx + side * 115, y: 195 },
      { x: cx + side * 185, y: 110 },
    ]);
  }

  if (pattern === 1) {
    // Bottom-entry grand double spiral
    return buildSmoothPath([
      { x: side < 0 ? -24 : GAME_W + 24, y: 360 },
      { x: cx - side * 60, y: 300 },
      { x: cx + side * 75, y: 205 },
      { x: cx + side * 15, y: 125 },
      { x: cx - side * 85, y: 175 },
      { x: cx - side * 40, y: 270 },
      { x: cx + side * 120, y: 170 },
      { x: cx + side * 190, y: -30 },
    ]);
  }

  if (pattern === 2) {
    // High-speed top-to-bottom S-ribbon
    return buildSmoothPath([
      { x: cx + side * 20, y: -24 },
      { x: cx + side * 130, y: 110 },
      { x: cx - side * 130, y: 220 },
      { x: cx + side * 120, y: 335 },
      { x: cx - side * 80, y: 385 },
      { x: cx - side * 195, y: 260 },
    ]);
  }

  if (pattern === 3) {
    // Twin side-to-side orbital arcs
    return buildSmoothPath([
      { x: side < 0 ? -24 : GAME_W + 24, y: 130 },
      { x: cx - side * 30, y: 170 },
      { x: cx + side * 90, y: 260 },
      { x: cx, y: 345 },
      { x: cx - side * 95, y: 255 },
      { x: cx + side * 40, y: 140 },
      { x: side < 0 ? GAME_W + 28 : -28, y: 70 },
    ]);
  }

  // Pattern 4: Deep dive & twin cross exit
  return buildSmoothPath([
    { x: cx + side * 110, y: -24 },
    { x: cx + side * 125, y: 220 },
    { x: cx + side * 30, y: 345 },
    { x: cx - side * 60, y: 290 },
    { x: cx - side * 90, y: 160 },
    { x: cx + side * 35, y: 95 },
    { x: cx + side * 195, y: 240 },
  ]);
}
