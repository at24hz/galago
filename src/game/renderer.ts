import {
  BEE_FRAME_0,
  BEE_FRAME_1,
  BEE_PALETTE,
  BOSS_DAMAGED_PALETTE,
  BOSS_FLASH_PALETTE,
  BOSS_FRAME_0,
  BOSS_FRAME_1,
  BOSS_HEALTHY_PALETTE,
  BUTTERFLY_FRAME_0,
  BUTTERFLY_FRAME_1,
  BUTTERFLY_PALETTE,
  CAPTURED_FIGHTER_PALETTE,
  DRAGONFLY_FRAME_0,
  DRAGONFLY_PALETTE,
  ENEMY_EXPLOSION_FRAMES,
  EXPLOSION_PALETTE,
  FIGHTER_PALETTE,
  FIGHTER_SPRITE,
  PLAYER_EXPLOSION_FRAMES,
  SCORPION_FRAME_0,
  SCORPION_PALETTE,
  drawPixelSprite,
} from './sprites';
import {
  Bullet,
  Enemy,
  Explosion,
  GAME_W,
  Particle,
  RenderSnapshot,
  ScorePopup,
  Star,
} from './types';

export class VectorRenderer {
  private ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  public render(state: RenderSnapshot, dpr: number, cssWidth: number, cssHeight: number): void {
    const ctx = this.ctx;
    const gameH = state.gameH;
    const playH = state.playH;

    ctx.save();
    ctx.scale((cssWidth * dpr) / GAME_W, (cssHeight * dpr) / gameH);

    // Deep retro arcade space backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, playH);
    bgGrad.addColorStop(0, '#02040d');
    bgGrad.addColorStop(0.6, '#040614');
    bgGrad.addColorStop(1, '#070a1c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, GAME_W, gameH);

    // Clip battlefield to [0, playH] so bullets/ships never overlap the lower touch zone
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, GAME_W, playH);
    ctx.clip();

    // Crisp square twinkling pixel starfield
    this.drawStars(state.stars, state.time);

    // Stepped retro Tractor Beam
    if (state.tractorBeamActive) {
      this.drawTractorBeam(
        state.tractorBeamActive.x,
        state.tractorBeamActive.y,
        state.tractorBeamActive.progress,
        state.time,
        state.tractorBeamActive.capturing,
        playH,
      );
    }

    // Bullets
    for (const b of state.bullets) {
      this.drawBullet(b, state.time);
    }

    // Enemies (crisp 1981 Galaga pixel sprites)
    for (const enemy of state.enemies) {
      if (enemy.state === 'waiting') continue;
      this.drawEnemy(enemy, state.time, state.formationBeat);
    }

    // Captured fighter being pulled into tractor beam
    if (state.player.capturedAnim?.active) {
      const ca = state.player.capturedAnim;
      this.drawFighter(ca.x, ca.y, 1, ca.angle, ca.progress > 0.55, false, state.time);
    }

    // Rescued fighter spinning down to dock
    if (state.player.rescueAnim?.active) {
      const ra = state.player.rescueAnim;
      this.drawFighter(ra.x, ra.y, 1, ra.angle, false, true, state.time);
    }

    // Active Player Fighter(s)
    if (state.player.alive && state.phase !== 'title' && state.phase !== 'game_over') {
      const blink =
        state.player.invulnerableTimer > 0 && Math.floor(state.time * 16) % 2 === 0;
      if (!blink) {
        if (state.player.dual) {
          this.drawFighter(state.player.x - 13, state.player.y, 1, 0, false, true, state.time);
          this.drawFighter(state.player.x + 13, state.player.y, 1, 0, false, true, state.time);
        } else {
          this.drawFighter(state.player.x, state.player.y, 1, 0, false, true, state.time);
        }
      }
    }

    // Authentic Pixel-Shatter Explosions & Flying Pixel Debris
    for (const exp of state.explosions) {
      this.drawExplosion(exp);
    }
    this.drawParticles(state.particles);

    // Floating Arcade Score Popups
    for (const p of state.popups) {
      this.drawPopup(p);
    }

    // Top HUD & Battlefield Bottom Bar (Lives + Stage Flags)
    this.drawHud(state);

    // Center Overlays inside battlefield
    const contentMidY = state.safeTop + (playH - state.safeTop) * 0.5;
    if (state.phase === 'title') {
      this.drawTitleScreen(state.time, contentMidY);
    } else if (state.phase === 'challenge_results' && state.challengeSummary) {
      this.drawChallengeResults(state, contentMidY);
    } else if (state.phase === 'game_over') {
      this.drawGameOver(state, contentMidY);
    } else if (state.bannerTimer > 0 && state.bannerText) {
      this.drawCenterBanner(state.bannerText, state.bannerSubtext, state.bannerColor, contentMidY);
    }

    ctx.restore();

    // Dedicated Lower Touch Slide & Hold Zone (below the fighter)
    this.drawTouchZone(state);

    // Subtle nostalgic CRT scanline texture
    this.drawScanlines(gameH);

    ctx.restore();
  }

  private drawScanlines(gameH: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.13)';
    for (let y = 0; y < gameH; y += 3) {
      ctx.fillRect(0, y, GAME_W, 1);
    }
  }

  private drawStars(stars: Star[], time: number): void {
    const ctx = this.ctx;
    for (const s of stars) {
      const twinkle = 0.35 + 0.65 * Math.sin(time * s.twinkleSpeed + s.twinklePhase);
      if (twinkle < 0.32) continue;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.color;
      const sz = s.size > 1.3 ? 2 : 1.5;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  /** Crisp Retro Pixel-Art Galaga Fighter */
  public drawFighter(
    x: number,
    y: number,
    scale = 1,
    angle = 0,
    isCapturedRed = false,
    showThruster = true,
    time = 0,
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Stepped retro pixel thruster flame
    if (showThruster) {
      const frame = Math.floor(time * 24) % 2;
      ctx.fillStyle = isCapturedRed ? '#ff944d' : '#38e8ff';
      ctx.fillRect(-2.4, 12.6, 4.8, frame === 0 ? 3.8 : 5.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.2, 12.6, 2.4, frame === 0 ? 2.2 : 3.2);
    }

    ctx.shadowColor = isCapturedRed ? 'rgba(255, 56, 85, 0.35)' : 'rgba(126, 243, 255, 0.25)';
    ctx.shadowBlur = 4;
    drawPixelSprite(
      ctx,
      FIGHTER_SPRITE,
      isCapturedRed ? CAPTURED_FIGHTER_PALETTE : FIGHTER_PALETTE,
      1.65,
    );
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  private drawEnemy(enemy: Enemy, time: number, formationBeat: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);

    // Classic 2-frame arcade wing toggle
    const frameIdx =
      enemy.state === 'formation'
        ? formationBeat < 0.5
          ? 0
          : 1
        : Math.floor(time * 8 + enemy.wingPhase) % 2;

    if (enemy.type === 'boss') {
      const palette =
        enemy.hitFlash > 0
          ? BOSS_FLASH_PALETTE
          : enemy.hp <= 1
            ? BOSS_DAMAGED_PALETTE
            : BOSS_HEALTHY_PALETTE;
      ctx.shadowColor =
        enemy.hp <= 1 ? 'rgba(96, 165, 250, 0.4)' : 'rgba(34, 223, 98, 0.3)';
      ctx.shadowBlur = 5;
      drawPixelSprite(ctx, frameIdx === 0 ? BOSS_FRAME_0 : BOSS_FRAME_1, palette, 1.65);
      ctx.shadowBlur = 0;
    } else if (enemy.type === 'butterfly') {
      ctx.shadowColor = 'rgba(255, 43, 74, 0.28)';
      ctx.shadowBlur = 4;
      drawPixelSprite(
        ctx,
        frameIdx === 0 ? BUTTERFLY_FRAME_0 : BUTTERFLY_FRAME_1,
        BUTTERFLY_PALETTE,
        1.65,
      );
      ctx.shadowBlur = 0;
    } else if (enemy.type === 'bee') {
      drawPixelSprite(
        ctx,
        frameIdx === 0 ? BEE_FRAME_0 : BEE_FRAME_1,
        BEE_PALETTE,
        1.6,
      );
    } else if (enemy.type === 'scorpion') {
      drawPixelSprite(ctx, SCORPION_FRAME_0, SCORPION_PALETTE, 1.65);
    } else if (enemy.type === 'dragonfly') {
      drawPixelSprite(ctx, DRAGONFLY_FRAME_0, DRAGONFLY_PALETTE, 1.65);
    } else if (enemy.type === 'captured_fighter') {
      this.drawFighter(0, 0, 0.92, 0, true, false, time);
    }

    ctx.restore();
  }

  /** Retro Stepped Concentric Pixel-Band Tractor Beam */
  private drawTractorBeam(
    x: number,
    y: number,
    progress: number,
    time: number,
    capturing: boolean,
    playH: number,
  ): void {
    const ctx = this.ctx;
    const maxLen = Math.max(40, playH - 52 - y);
    const len = Math.max(8, maxLen * progress);
    const topHalfW = 10;
    const botHalfW = 10 + 38 * progress;

    ctx.save();

    // Translucent stepped cone glow
    const coneGrad = ctx.createLinearGradient(x, y, x, y + len);
    coneGrad.addColorStop(0, capturing ? 'rgba(255, 65, 130, 0.34)' : 'rgba(56, 232, 255, 0.32)');
    coneGrad.addColorStop(0.6, capturing ? 'rgba(139, 92, 246, 0.24)' : 'rgba(37, 99, 235, 0.24)');
    coneGrad.addColorStop(1, 'rgba(56, 232, 255, 0.08)');

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(x - topHalfW, y + 8);
    ctx.lineTo(x + topHalfW, y + 8);
    ctx.lineTo(x + botHalfW, y + len);
    ctx.lineTo(x - botHalfW, y + len);
    ctx.closePath();
    ctx.fill();

    // Retro stepped horizontal arcade pixel-wave bands
    const bandCount = 14;
    const scroll = (time * 3.8) % 1;
    for (let i = 0; i < bandCount; i++) {
      const f = (i + scroll) / bandCount;
      if (f > progress) continue;
      const py = Math.round(y + 10 + f * maxLen);
      const halfW = topHalfW + (botHalfW - topHalfW) * (f / Math.max(0.05, progress));
      const color =
        i % 3 === 0
          ? capturing
            ? '#ff7ab8'
            : '#7ef3ff'
          : i % 3 === 1
            ? '#38bdf8'
            : '#e0f2fe';

      ctx.fillStyle = color;
      ctx.globalAlpha = 0.55 + 0.4 * Math.sin(time * 18 + i);
      // Draw pixelated curved-arc segments
      const segs = 9;
      for (let s = 0; s < segs; s++) {
        const u = (s / (segs - 1)) * 2 - 1; // -1..1
        const sx = Math.round(x + u * halfW * 0.92);
        const sy = py + Math.round((1 - u * u) * 3);
        ctx.fillRect(sx - 2, sy, 4, 2.5);
      }
    }

    ctx.restore();
  }

  /** Crisp Retro Pixel Missiles & Enemy Shots */
  private drawBullet(b: Bullet, time: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(Math.round(b.x), Math.round(b.y));

    if (b.fromPlayer) {
      // Classic Galaga pixel missile (red tip, white core, blue side fins)
      ctx.fillStyle = '#ff2e4c';
      ctx.fillRect(-1.5, -7, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -4, 3, 7);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-3, 1, 1.5, 3);
      ctx.fillRect(1.5, 1, 1.5, 3);
    } else {
      // Flashing retro enemy pixel bolt
      const blink = Math.floor(time * 20) % 2 === 0;
      ctx.fillStyle = blink ? '#ff3550' : '#ff9900';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(-1.5, -1.5, 3, 3);
    }

    ctx.restore();
  }

  /** Classic 1981 Galaga 4-Frame Pixel-Shatter Explosion */
  private drawExplosion(exp: Explosion): void {
    const ctx = this.ctx;
    const t = Math.min(0.999, exp.age / exp.duration);
    const frames = exp.isPlayer ? PLAYER_EXPLOSION_FRAMES : ENEMY_EXPLOSION_FRAMES;
    const frameIdx = Math.min(frames.length - 1, Math.floor(t * frames.length));

    // Slightly expand pixel pitch on later shatter frames so dots fly visibly outward
    const basePx = exp.isPlayer ? 2.15 : exp.maxRadius > 24 ? 2.15 : 1.75;
    const pxSize = basePx * (1 + frameIdx * 0.14);

    ctx.save();
    ctx.translate(Math.round(exp.x), Math.round(exp.y));

    // Classic retro flash on frame 0
    if (frameIdx === 0) {
      ctx.shadowColor = exp.isPlayer ? 'rgba(255, 225, 71, 0.7)' : 'rgba(255, 120, 80, 0.55)';
      ctx.shadowBlur = 8;
    }

    drawPixelSprite(ctx, frames[frameIdx], EXPLOSION_PALETTE, pxSize);
    ctx.restore();
  }

  /** Shattering Square Pixel Debris Dots (authentic retro arcade scatter) */
  private drawParticles(particles: Particle[]): void {
    const ctx = this.ctx;
    for (const p of particles) {
      const progress = p.life / p.maxLife;
      if (progress >= 1) continue;
      // Classic arcade blink-out during final 35% of life
      if (progress > 0.65 && Math.floor(p.life * 28) % 2 === 0) continue;

      ctx.globalAlpha = progress < 0.75 ? 1 : 0.75;
      ctx.fillStyle = p.color;
      const sz = Math.max(1.5, Math.round(p.size));
      ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  private drawPopup(p: ScorePopup): void {
    const ctx = this.ctx;
    const t = p.age / p.duration;
    if (t > 0.8 && Math.floor(t * 25) % 2 === 0) return;

    ctx.save();
    ctx.font = '900 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const py = Math.round(p.y - t * 12);
    ctx.fillStyle = '#030510';
    ctx.fillText(p.text, Math.round(p.x) + 1, py + 1);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, Math.round(p.x), py);
    ctx.restore();
  }

  /** Classic Arcade Top HUD + Battlefield Bottom Lives & Stage Flags */
  private drawHud(state: RenderSnapshot): void {
    const ctx = this.ctx;
    ctx.save();

    const blink1Up =
      state.phase === 'playing' || state.phase === 'stage_intro'
        ? Math.floor(state.time * 3.5) % 2 === 0
        : true;

    const hudTop = state.safeTop + 8;

    ctx.font = '900 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textBaseline = 'top';

    if (blink1Up) {
      ctx.fillStyle = '#ff3550';
      ctx.textAlign = 'left';
      ctx.fillText('1UP', 20, hudTop);
    }

    ctx.fillStyle = '#ff3550';
    ctx.textAlign = 'center';
    ctx.fillText('HIGH SCORE', GAME_W / 2, hudTop);

    ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#f8fbff';
    ctx.textAlign = 'left';
    ctx.fillText(String(state.score).padStart(2, '0'), 18, hudTop + 14);

    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(state.highScore, state.score)), GAME_W / 2, hudTop + 14);

    // Lives (left) & Stage Flags (right) right above the lower touch zone
    const hudBottomY = state.playH - 16;
    const reserveLives = Math.max(0, state.lives - 1);
    const displayLives = Math.min(5, reserveLives);
    for (let i = 0; i < displayLives; i++) {
      this.drawFighter(18 + i * 20, hudBottomY, 0.56, 0, false, false, 0);
    }
    if (reserveLives > 5) {
      ctx.font = '800 10px ui-monospace, monospace';
      ctx.fillStyle = '#7ef3ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${reserveLives - 5}`, 18 + 5 * 20, hudBottomY + 1);
    }

    if (state.stage > 0) {
      this.drawStageFlags(state.stage, GAME_W - 14, hudBottomY + 7);
    }

    ctx.restore();
  }

  /** Dedicated Lower Touch Track below the Fighter so thumbs never block gameplay */
  private drawTouchZone(state: RenderSnapshot): void {
    const ctx = this.ctx;
    const topY = state.playH;
    const h = state.gameH - topY;
    if (h < 20) return;

    ctx.save();

    // Console backdrop
    const padGrad = ctx.createLinearGradient(0, topY, 0, state.gameH);
    padGrad.addColorStop(0, '#070c1f');
    padGrad.addColorStop(1, '#02040d');
    ctx.fillStyle = padGrad;
    ctx.fillRect(0, topY, GAME_W, h);

    // Top glowing retro divider line
    ctx.fillStyle = state.pointerActive ? 'rgba(56, 232, 255, 0.7)' : 'rgba(56, 232, 255, 0.3)';
    ctx.fillRect(0, topY, GAME_W, 1.5);

    // Inner framed slide pad extends close to the bottom edge with minimal home-bar clearance
    const bottomClear = Math.min(16, Math.round(state.safeBottom * 0.5));
    const usableH = Math.max(46, h - bottomClear);
    const padX = 12;
    const padY = topY + 8;
    const padW = GAME_W - 24;
    const padH = Math.max(42, usableH - 14);

    ctx.fillStyle = state.pointerActive
      ? 'rgba(18, 36, 74, 0.52)'
      : 'rgba(12, 22, 48, 0.42)';
    ctx.fillRect(padX, padY, padW, padH);

    // Crisp retro pixel corner brackets
    const bracketColor = state.pointerActive ? '#38e8ff' : 'rgba(92, 148, 230, 0.55)';
    ctx.fillStyle = bracketColor;
    const bLen = 10;
    // Top-left
    ctx.fillRect(padX, padY, bLen, 2);
    ctx.fillRect(padX, padY, 2, bLen);
    // Top-right
    ctx.fillRect(padX + padW - bLen, padY, bLen, 2);
    ctx.fillRect(padX + padW - 2, padY, 2, bLen);
    // Bottom-left
    ctx.fillRect(padX, padY + padH - 2, bLen, 2);
    ctx.fillRect(padX, padY + padH - bLen, 2, bLen);
    // Bottom-right
    ctx.fillRect(padX + padW - bLen, padY + padH - 2, bLen, 2);
    ctx.fillRect(padX + padW - 2, padY + padH - bLen, 2, bLen);

    // Subtle horizontal pixel track ticks
    const trackY = Math.round(padY + padH * 0.5);
    ctx.fillStyle = 'rgba(126, 243, 255, 0.14)';
    for (let tx = padX + 18; tx < padX + padW - 18; tx += 12) {
      ctx.fillRect(tx, trackY - 1, 4, 2);
    }

    // Guide label
    ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = state.pointerActive
      ? 'rgba(126, 243, 255, 0.85)'
      : 'rgba(148, 178, 224, 0.55)';
    ctx.fillText('◀   SLIDE & HOLD TO FIRE   ▶', GAME_W / 2, padY + padH * 0.74);

    // Live glowing thumb/ship alignment indicator puck on top edge of track
    const clampedX = Math.max(padX + 20, Math.min(padX + padW - 20, state.player.x));
    const puckW = state.player.dual ? 38 : 26;
    ctx.fillStyle = state.pointerActive ? '#38e8ff' : 'rgba(56, 232, 255, 0.45)';
    ctx.fillRect(Math.round(clampedX - puckW / 2), padY + 8, puckW, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(clampedX - 4), padY + 8, 8, 4);

    ctx.restore();
  }

  /** Classic Galaga Stage Pennant Flags (50 / 30 / 20 / 10 / 5 / 1) */
  private drawStageFlags(stage: number, rightX: number, baseY: number): void {
    const ctx = this.ctx;
    const tokens: number[] = [];
    let rem = stage;
    for (const denom of [50, 30, 20, 10, 5, 1]) {
      while (rem >= denom) {
        tokens.push(denom);
        rem -= denom;
      }
    }

    let cursorX = rightX;
    for (const val of tokens) {
      const w = val >= 10 ? 13 : 9;
      const h = val >= 10 ? 15 : 13;
      cursorX -= w + 2;

      ctx.save();
      ctx.translate(Math.round(cursorX), Math.round(baseY));

      // Flag pole
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(1, -h, 2, h);

      if (val === 1) {
        ctx.fillStyle = '#ff2e4c';
        ctx.fillRect(3, -h, 6, 7);
        ctx.fillRect(9, -h + 2, 2, 3);
        ctx.fillStyle = '#ffe147';
        ctx.fillRect(3, -h + 2, 5, 3);
      } else if (val === 5) {
        ctx.fillStyle = '#ffe147';
        ctx.fillRect(3, -h, 7, 7);
        ctx.fillRect(10, -h + 2, 2, 3);
        ctx.fillStyle = '#ff2e4c';
        ctx.fillRect(3, -h + 2, 5, 3);
      } else {
        ctx.fillStyle =
          val >= 50 ? '#38e8ff' : val >= 30 ? '#a855f7' : val >= 20 ? '#22c55e' : '#ff2e4c';
        ctx.fillRect(3, -h, w - 2, 9);
        ctx.fillStyle = '#ffe147';
        ctx.font = '800 6.5px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(val), 3.5, -h + 1.5);
      }

      ctx.restore();
    }
  }

  private drawTitleScreen(time: number, midY: number): void {
    const ctx = this.ctx;
    const offsetY = midY - 236;
    ctx.save();

    // Retro arcade GALAGO logo
    const glow = 8 + 4 * Math.sin(time * 3);
    ctx.shadowColor = 'rgba(56, 232, 255, 0.55)';
    ctx.shadowBlur = glow;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const titleGrad = ctx.createLinearGradient(0, 74 + offsetY, 0, 128 + offsetY);
    titleGrad.addColorStop(0, '#ffe45e');
    titleGrad.addColorStop(0.5, '#ff4d6d');
    titleGrad.addColorStop(1, '#38e8ff');

    ctx.font = '900 48px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = titleGrad;
    ctx.fillText('GALAGO', GAME_W / 2, 100 + offsetY);

    ctx.shadowBlur = 0;
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.fillStyle = '#7ef3ff';
    ctx.fillText('CLASSIC RETRO ARCADE EDITION', GAME_W / 2, 132 + offsetY);

    // Classic arcade cast & score table using crisp pixel sprites
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillStyle = '#ffe147';
    ctx.fillText('— SCORE ADVANCE TABLE —', GAME_W / 2, 168 + offsetY);

    const rows: { type: 'boss' | 'butterfly' | 'bee'; label: string; pts: string; y: number }[] = [
      { type: 'boss', label: 'BOSS GALAGA', pts: '150 / 400–1600', y: 202 + offsetY },
      { type: 'butterfly', label: 'BUTTERFLY', pts: '80 / 160 PTS', y: 236 + offsetY },
      { type: 'bee', label: 'BEE', pts: '50 / 100 PTS', y: 270 + offsetY },
    ];

    const frameIdx = Math.floor(time * 3.2) % 2;
    for (const r of rows) {
      ctx.save();
      ctx.translate(88, r.y);
      if (r.type === 'boss') {
        drawPixelSprite(
          ctx,
          frameIdx === 0 ? BOSS_FRAME_0 : BOSS_FRAME_1,
          BOSS_HEALTHY_PALETTE,
          1.45,
        );
      } else if (r.type === 'butterfly') {
        drawPixelSprite(
          ctx,
          frameIdx === 0 ? BUTTERFLY_FRAME_0 : BUTTERFLY_FRAME_1,
          BUTTERFLY_PALETTE,
          1.45,
        );
      } else {
        drawPixelSprite(ctx, frameIdx === 0 ? BEE_FRAME_0 : BEE_FRAME_1, BEE_PALETTE, 1.45);
      }
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillStyle = '#e2ecff';
      ctx.fillText(r.label, 114, r.y);

      ctx.textAlign = 'right';
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillStyle = '#7ef3ff';
      ctx.fillText(r.pts, GAME_W - 36, r.y);
    }

    // Mini fighter preview
    this.drawFighter(GAME_W / 2, 326 + offsetY, 1.35, 0, false, true, time);

    // Blinking start prompt
    if (Math.floor(time * 2.4) % 2 === 0) {
      ctx.textAlign = 'center';
      ctx.font = '800 13px ui-monospace, monospace';
      ctx.fillStyle = '#ffe147';
      ctx.fillText('TOUCH & HOLD OR SPACE TO PLAY', GAME_W / 2, 382 + offsetY);
    }

    ctx.textAlign = 'center';
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillStyle = '#8aa0c8';
    ctx.fillText('1ST BONUS 20000 PTS • EVERY 70000 PTS', GAME_W / 2, 410 + offsetY);

    ctx.restore();
  }

  private drawCenterBanner(text: string, subtext: string, color: string, midY: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 8;

    ctx.font = '900 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = color;
    ctx.fillText(text, GAME_W / 2, midY - 8);

    if (subtext) {
      ctx.font = '700 12px ui-monospace, monospace';
      ctx.fillStyle = '#f8fbff';
      ctx.fillText(subtext, GAME_W / 2, midY + 16);
    }
    ctx.restore();
  }

  private drawChallengeResults(state: RenderSnapshot, midY: number): void {
    const s = state.challengeSummary;
    if (!s) return;
    const ctx = this.ctx;
    const baseY = midY - 24;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '800 14px ui-monospace, monospace';
    ctx.fillStyle = '#38e8ff';
    ctx.fillText(`NUMBER OF HITS    ${String(s.displayedHits).padStart(2, ' ')}`, GAME_W / 2, baseY);

    if (s.phase === 'bonus' || s.phase === 'done') {
      if (s.perfect) {
        ctx.font = '900 20px ui-monospace, monospace';
        ctx.fillStyle = '#ff3550';
        ctx.fillText('PERFECT !', GAME_W / 2, baseY + 38);

        ctx.font = '800 15px ui-monospace, monospace';
        ctx.fillStyle = '#ffe147';
        ctx.fillText('SPECIAL BONUS  10000 PTS', GAME_W / 2, baseY + 68);
      } else {
        ctx.font = '800 15px ui-monospace, monospace';
        ctx.fillStyle = '#ffe147';
        ctx.fillText(`BONUS             ${s.bonus}`, GAME_W / 2, baseY + 44);
      }
    }
    ctx.restore();
  }

  private drawGameOver(state: RenderSnapshot, midY: number): void {
    const ctx = this.ctx;
    const topY = midY - 112;
    ctx.save();

    ctx.fillStyle = 'rgba(3, 5, 16, 0.8)';
    ctx.fillRect(28, topY, GAME_W - 56, 224);
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(28, topY, GAME_W - 56, 224);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 22px ui-monospace, monospace';
    ctx.fillStyle = '#ff3550';
    ctx.fillText('GAME OVER', GAME_W / 2, topY + 34);

    ctx.font = '800 12px ui-monospace, monospace';
    ctx.fillStyle = '#ffe147';
    ctx.fillText('— RESULTS —', GAME_W / 2, topY + 66);

    const ratio = state.shotsFired > 0 ? ((state.shotsHit / state.shotsFired) * 100).toFixed(1) : '0.0';

    const lines: [string, string, string][] = [
      ['SHOTS FIRED', String(state.shotsFired), '#38e8ff'],
      ['NUMBER OF HITS', String(state.shotsHit), '#38e8ff'],
      ['HIT-MISS RATIO', `${ratio} %`, '#f8fbff'],
    ];

    lines.forEach(([label, val, col], idx) => {
      const y = topY + 96 + idx * 24;
      ctx.textAlign = 'left';
      ctx.fillStyle = col;
      ctx.fillText(label, 52, y);
      ctx.textAlign = 'right';
      ctx.fillText(val, GAME_W - 52, y);
    });

    if (Math.floor(state.time * 2.4) % 2 === 0) {
      ctx.textAlign = 'center';
      ctx.font = '800 13px ui-monospace, monospace';
      ctx.fillStyle = '#ffe147';
      ctx.fillText('PRESS SPACE OR TAP TO RETRY', GAME_W / 2, topY + 194);
    }

    ctx.restore();
  }
}
