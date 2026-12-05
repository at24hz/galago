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
    ctx.save();
    ctx.scale((cssWidth * dpr) / GAME_W, (cssHeight * dpr) / gameH);

    // Deep arcade space backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, gameH);
    bgGrad.addColorStop(0, '#030510');
    bgGrad.addColorStop(0.55, '#040714');
    bgGrad.addColorStop(1, '#070b1d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, GAME_W, gameH);

    // Twinkling multi-color starfield
    this.drawStars(state.stars, state.time);

    // Tractor Beam (drawn behind Boss & Fighter)
    if (state.tractorBeamActive) {
      this.drawTractorBeam(
        state.tractorBeamActive.x,
        state.tractorBeamActive.y,
        state.tractorBeamActive.progress,
        state.time,
        state.tractorBeamActive.capturing,
        gameH,
      );
    }

    // Bullets
    for (const b of state.bullets) {
      this.drawBullet(b, state.time);
    }

    // Enemies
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
          this.drawFighter(state.player.x - 11.5, state.player.y, 1, 0, false, true, state.time);
          this.drawFighter(state.player.x + 11.5, state.player.y, 1, 0, false, true, state.time);
        } else {
          this.drawFighter(state.player.x, state.player.y, 1, 0, false, true, state.time);
        }
      }
    }

    // Vector Explosions & Particles
    for (const exp of state.explosions) {
      this.drawExplosion(exp);
    }
    this.drawParticles(state.particles);

    // Floating Score Popups
    for (const p of state.popups) {
      this.drawPopup(p);
    }

    // Classic Arcade Top & Bottom HUD
    this.drawHud(state);

    // Center Banners / Overlays
    if (state.phase === 'title') {
      this.drawTitleScreen(state.time, gameH);
    } else if (state.phase === 'challenge_results' && state.challengeSummary) {
      this.drawChallengeResults(state, gameH);
    } else if (state.phase === 'game_over') {
      this.drawGameOver(state, gameH);
    } else if (state.bannerTimer > 0 && state.bannerText) {
      this.drawCenterBanner(state.bannerText, state.bannerSubtext, state.bannerColor, gameH);
    }

    if (state.paused && state.phase !== 'title' && state.phase !== 'game_over') {
      this.drawPauseOverlay(gameH);
    }

    ctx.restore();
  }

  private drawStars(stars: Star[], time: number): void {
    const ctx = this.ctx;
    for (const s of stars) {
      const twinkle = 0.4 + 0.6 * Math.sin(time * s.twinkleSpeed + s.twinklePhase);
      if (twinkle < 0.25) continue;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Crisp high-res vector Galaga Starfighter */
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

    // Thruster flame
    if (showThruster) {
      const flicker = 0.8 + 0.35 * Math.sin(time * 48);
      const flameGrad = ctx.createRadialGradient(0, 12.5, 0.5, 0, 14, 5.5 * flicker);
      flameGrad.addColorStop(0, '#ffffff');
      flameGrad.addColorStop(0.45, isCapturedRed ? '#ff944d' : '#38e8ff');
      flameGrad.addColorStop(1, 'rgba(56, 232, 255, 0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.ellipse(0, 13.5, 3.2, 5.2 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const hullMain = isCapturedRed ? '#ff3a54' : '#f4f8ff';
    const hullShade = isCapturedRed ? '#b3142e' : '#bfd0ea';
    const accent = isCapturedRed ? '#ffe047' : '#ff2e4c';
    const canopyTop = isCapturedRed ? '#38e8ff' : '#63dcff';
    const canopyBot = isCapturedRed ? '#0284c7' : '#1b5ee6';

    const hullGrad = ctx.createLinearGradient(0, -14, 0, 12);
    hullGrad.addColorStop(0, hullMain);
    hullGrad.addColorStop(1, hullShade);

    // Outer swept wings
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(-2.5, -3);
    ctx.lineTo(-11.5, 5);
    ctx.lineTo(-11.5, 10.5);
    ctx.lineTo(-8, 10.5);
    ctx.lineTo(-8, 7.2);
    ctx.lineTo(-2.8, 4.2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2.5, -3);
    ctx.lineTo(11.5, 5);
    ctx.lineTo(11.5, 10.5);
    ctx.lineTo(8, 10.5);
    ctx.lineTo(8, 7.2);
    ctx.lineTo(2.8, 4.2);
    ctx.closePath();
    ctx.fill();

    // Wingtip laser pods
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(-11.8, 1.5, 2.2, 5.8, 1);
    ctx.roundRect(9.6, 1.5, 2.2, 5.8, 1);
    ctx.fill();

    // Mid-wing chevrons
    ctx.beginPath();
    ctx.moveTo(-3.2, 0.2);
    ctx.lineTo(-7.2, 3.6);
    ctx.lineTo(-7.2, 7.8);
    ctx.lineTo(-4.4, 7.8);
    ctx.lineTo(-4.4, 4.8);
    ctx.lineTo(-2.6, 3.1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(3.2, 0.2);
    ctx.lineTo(7.2, 3.6);
    ctx.lineTo(7.2, 7.8);
    ctx.lineTo(4.4, 7.8);
    ctx.lineTo(4.4, 4.8);
    ctx.lineTo(2.6, 3.1);
    ctx.closePath();
    ctx.fill();

    // Central fuselage
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(0, -14.5);
    ctx.lineTo(2.3, -8.2);
    ctx.lineTo(3.1, 5.2);
    ctx.lineTo(4.7, 8.8);
    ctx.lineTo(2.1, 8.8);
    ctx.lineTo(1.3, 11.4);
    ctx.lineTo(-1.3, 11.4);
    ctx.lineTo(-2.1, 8.8);
    ctx.lineTo(-4.7, 8.8);
    ctx.lineTo(-3.1, 5.2);
    ctx.lineTo(-2.3, -8.2);
    ctx.closePath();
    ctx.fill();

    // Nose tip accent
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -14.5);
    ctx.lineTo(1.2, -10.4);
    ctx.lineTo(-1.2, -10.4);
    ctx.closePath();
    ctx.fill();

    // Glass cockpit
    const canopyGrad = ctx.createLinearGradient(0, -6.5, 0, 2.5);
    canopyGrad.addColorStop(0, canopyTop);
    canopyGrad.addColorStop(1, canopyBot);
    ctx.fillStyle = canopyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -6.8);
    ctx.lineTo(1.6, -2.0);
    ctx.lineTo(1.2, 2.4);
    ctx.lineTo(-1.2, 2.4);
    ctx.lineTo(-1.6, -2.0);
    ctx.closePath();
    ctx.fill();

    // Crisp outer rim highlight
    ctx.strokeStyle = isCapturedRed ? 'rgba(255,220,120,0.4)' : 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, -14.5);
    ctx.lineTo(2.3, -8.2);
    ctx.lineTo(11.5, 5);
    ctx.moveTo(0, -14.5);
    ctx.lineTo(-2.3, -8.2);
    ctx.lineTo(-11.5, 5);
    ctx.stroke();

    ctx.restore();
  }

  private drawEnemy(enemy: Enemy, time: number, formationBeat: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);

    const flap =
      enemy.state === 'formation'
        ? Math.sin(formationBeat * Math.PI * 2)
        : Math.sin(time * 15 + enemy.wingPhase);

    if (enemy.type === 'boss') {
      this.drawBossGalaga(enemy.hp <= 1, flap, enemy.hitFlash > 0);
    } else if (enemy.type === 'butterfly') {
      this.drawButterfly(flap);
    } else if (enemy.type === 'bee') {
      this.drawBee(flap);
    } else if (enemy.type === 'scorpion') {
      this.drawScorpion(flap);
    } else if (enemy.type === 'dragonfly') {
      this.drawDragonfly(flap);
    } else if (enemy.type === 'captured_fighter') {
      this.drawFighter(0, 0, 0.92, 0, true, false, time);
    }

    ctx.restore();
  }

  /** Classic Boss Galaga (Green/Yellow full HP -> Electric Blue/Violet when damaged) */
  private drawBossGalaga(damaged: boolean, flap: number, flash: boolean): void {
    const ctx = this.ctx;
    const wingLift = flap * 2.2;

    const bodyPrimary = flash ? '#ffffff' : damaged ? '#3b82f6' : '#18d45c';
    const bodyDark = flash ? '#dbeafe' : damaged ? '#1d4ed8' : '#0b8a3b';
    const trimColor = flash ? '#ffffff' : damaged ? '#d946ef' : '#ffe147';
    const eyeColor = damaged ? '#38f8ff' : '#ff2e4c';

    // Subtle alien aura
    ctx.shadowColor = damaged ? 'rgba(96, 165, 250, 0.45)' : 'rgba(34, 211, 94, 0.35)';
    ctx.shadowBlur = 7;

    // Swept outer armored wings
    const wingGrad = ctx.createLinearGradient(0, -10, 0, 11);
    wingGrad.addColorStop(0, bodyPrimary);
    wingGrad.addColorStop(1, bodyDark);
    ctx.fillStyle = wingGrad;

    // Left wing
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.bezierCurveTo(-11, -9 - wingLift, -14.5, -2 - wingLift * 0.5, -13, 5 + wingLift * 0.4);
    ctx.lineTo(-8.5, 9.5 + wingLift * 0.5);
    ctx.lineTo(-5.5, 4.5);
    ctx.closePath();
    ctx.fill();

    // Right wing
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.bezierCurveTo(11, -9 - wingLift, 14.5, -2 - wingLift * 0.5, 13, 5 + wingLift * 0.4);
    ctx.lineTo(8.5, 9.5 + wingLift * 0.5);
    ctx.lineTo(5.5, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;

    // Yellow/Violet shoulder crests & wing accents
    ctx.fillStyle = trimColor;
    ctx.beginPath();
    ctx.moveTo(-5.5, -4);
    ctx.lineTo(-11.2, -1.5 - wingLift * 0.4);
    ctx.lineTo(-9.5, 3.8);
    ctx.lineTo(-5, 1.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(5.5, -4);
    ctx.lineTo(11.2, -1.5 - wingLift * 0.4);
    ctx.lineTo(9.5, 3.8);
    ctx.lineTo(5, 1.5);
    ctx.closePath();
    ctx.fill();

    // Iconic crown horns
    ctx.fillStyle = trimColor;
    ctx.beginPath();
    ctx.moveTo(-2.6, -7.2);
    ctx.lineTo(-6.2, -12.5);
    ctx.lineTo(-1.2, -9.2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2.6, -7.2);
    ctx.lineTo(6.2, -12.5);
    ctx.lineTo(1.2, -9.2);
    ctx.closePath();
    ctx.fill();

    // Central armored thorax
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.bezierCurveTo(6.5, -9, 7.2, 2, 4.6, 8.5);
    ctx.lineTo(2.2, 11.2);
    ctx.lineTo(0, 8.2);
    ctx.lineTo(-2.2, 11.2);
    ctx.lineTo(-4.6, 8.5);
    ctx.bezierCurveTo(-7.2, 2, -6.5, -9, 0, -10.5);
    ctx.closePath();
    ctx.fill();

    // Chest crest
    ctx.fillStyle = trimColor;
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(3.4, -0.5);
    ctx.lineTo(0, 5.2);
    ctx.lineTo(-3.4, -0.5);
    ctx.closePath();
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.ellipse(-2.6, -4.4, 1.5, 1.9, -0.25, 0, Math.PI * 2);
    ctx.ellipse(2.6, -4.4, 1.5, 1.9, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Armor crack lines when damaged
    if (damaged) {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-3.2, -1);
      ctx.lineTo(-0.5, 1.2);
      ctx.lineTo(2.8, -0.6);
      ctx.stroke();
    }
  }

  /** Classic Butterfly / Goei (Red wings, White thorax, Yellow wing tips) */
  private drawButterfly(flap: number): void {
    const ctx = this.ctx;
    const spread = 1 + flap * 0.14;
    const tilt = flap * 2.1;

    ctx.shadowColor = 'rgba(255, 46, 76, 0.35)';
    ctx.shadowBlur = 5;

    const wingGrad = ctx.createLinearGradient(0, -8, 0, 8);
    wingGrad.addColorStop(0, '#ff3355');
    wingGrad.addColorStop(1, '#c41234');
    ctx.fillStyle = wingGrad;

    // Upper butterfly wings
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.bezierCurveTo(-7 * spread, -10 - tilt, -13 * spread, -7 - tilt, -11.5 * spread, 0.5);
    ctx.lineTo(-3, 2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2, -2);
    ctx.bezierCurveTo(7 * spread, -10 - tilt, 13 * spread, -7 - tilt, 11.5 * spread, 0.5);
    ctx.lineTo(3, 2);
    ctx.closePath();
    ctx.fill();

    // Lower wings
    ctx.beginPath();
    ctx.moveTo(-2.5, 1);
    ctx.bezierCurveTo(-9.5 * spread, 1.5, -10 * spread, 8 + tilt * 0.4, -4.2, 8.8);
    ctx.lineTo(-1.8, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2.5, 1);
    ctx.bezierCurveTo(9.5 * spread, 1.5, 10 * spread, 8 + tilt * 0.4, 4.2, 8.8);
    ctx.lineTo(1.8, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;

    // Golden wing accents
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.ellipse(-7.8 * spread, -3.5 - tilt * 0.4, 2.2, 1.3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(7.8 * spread, -3.5 - tilt * 0.4, 2.2, 1.3, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white central body
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath();
    ctx.moveTo(0, -8.2);
    ctx.bezierCurveTo(3.2, -5.5, 3.4, 3.5, 0, 9.2);
    ctx.bezierCurveTo(-3.4, 3.5, -3.2, -5.5, 0, -8.2);
    ctx.closePath();
    ctx.fill();

    // Blue head stripe & antennae
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -4.6, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ff6b81';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-1.2, -7.2);
    ctx.lineTo(-3.6, -10.8);
    ctx.moveTo(1.2, -7.2);
    ctx.lineTo(3.6, -10.8);
    ctx.stroke();
  }

  /** Classic Bee / Zako (Yellow wings, Electric-Blue thorax, Red eyes) */
  private drawBee(flap: number): void {
    const ctx = this.ctx;
    const wingY = flap * 2.2;

    // Translucent golden-yellow wings
    ctx.fillStyle = '#ffd93d';
    ctx.beginPath();
    ctx.moveTo(-2.5, -2.5);
    ctx.bezierCurveTo(-9.5, -8 - wingY, -12, -1 - wingY * 0.4, -9.2, 3.8);
    ctx.lineTo(-3, 2.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2.5, -2.5);
    ctx.bezierCurveTo(9.5, -8 - wingY, 12, -1 - wingY * 0.4, 9.2, 3.8);
    ctx.lineTo(3, 2.5);
    ctx.closePath();
    ctx.fill();

    // Lower yellow fins
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-2.5, 2);
    ctx.lineTo(-7.2, 7.2 + wingY * 0.3);
    ctx.lineTo(-3.2, 7.6);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(2.5, 2);
    ctx.lineTo(7.2, 7.2 + wingY * 0.3);
    ctx.lineTo(3.2, 7.6);
    ctx.closePath();
    ctx.fill();

    // Electric-blue striped bee body
    const bodyGrad = ctx.createLinearGradient(0, -8, 0, 9);
    bodyGrad.addColorStop(0, '#4da3ff');
    bodyGrad.addColorStop(1, '#1d56d8');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -8.4);
    ctx.bezierCurveTo(4.2, -5.8, 4.4, 2.5, 0, 9.4);
    ctx.bezierCurveTo(-4.4, 2.5, -4.2, -5.8, 0, -8.4);
    ctx.closePath();
    ctx.fill();

    // Yellow thorax bands
    ctx.fillStyle = '#ffe566';
    ctx.fillRect(-2.6, -1.5, 5.2, 1.7);
    ctx.fillRect(-2.1, 2.1, 4.2, 1.5);

    // Bright red eyes
    ctx.fillStyle = '#ff2e4c';
    ctx.beginPath();
    ctx.arc(-1.8, -4.8, 1.35, 0, Math.PI * 2);
    ctx.arc(1.8, -4.8, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Challenging / Morph Special: Galaxian Flagship / Scorpion Homage */
  private drawScorpion(flap: number): void {
    const ctx = this.ctx;
    const pulse = flap * 1.4;

    ctx.fillStyle = '#ffe147';
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.lineTo(4.5, -3);
    ctx.lineTo(11.5, -5.5 - pulse);
    ctx.lineTo(10, 4);
    ctx.lineTo(4, 2.5);
    ctx.lineTo(3, 9.5);
    ctx.lineTo(0, 6.5);
    ctx.lineTo(-3, 9.5);
    ctx.lineTo(-4, 2.5);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-11.5, -5.5 - pulse);
    ctx.lineTo(-4.5, -3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ff2e4c';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(3.2, 1);
    ctx.lineTo(0, 5.2);
    ctx.lineTo(-3.2, 1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38e8ff';
    ctx.beginPath();
    ctx.arc(0, -2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Challenging / Morph Special: Sleek Cyan-Emerald Dragonfly */
  private drawDragonfly(flap: number): void {
    const ctx = this.ctx;
    const wing = flap * 2;

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.ellipse(-6.5, -2 - wing * 0.4, 5.8, 2.1, -0.25, 0, Math.PI * 2);
    ctx.ellipse(6.5, -2 - wing * 0.4, 5.8, 2.1, 0.25, 0, Math.PI * 2);
    ctx.ellipse(-5.2, 2.8 + wing * 0.3, 4.6, 1.7, 0.25, 0, Math.PI * 2);
    ctx.ellipse(5.2, 2.8 + wing * 0.3, 4.6, 1.7, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(2.8, -2);
    ctx.lineTo(1.6, 9.5);
    ctx.lineTo(-1.6, 9.5);
    ctx.lineTo(-2.8, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-1.8, -5.2, 1.4, 0, Math.PI * 2);
    ctx.arc(1.8, -5.2, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Iconic Galaga Concentric Shimmering Tractor Beam */
  private drawTractorBeam(
    x: number,
    y: number,
    progress: number,
    time: number,
    capturing: boolean,
    gameH: number,
  ): void {
    const ctx = this.ctx;
    const maxLen = gameH - 58 - y;
    const len = Math.max(8, maxLen * progress);
    const topHalfW = 10;
    const botHalfW = 10 + 38 * progress;

    ctx.save();

    // Soft translucent energy cone
    const coneGrad = ctx.createLinearGradient(x, y, x, y + len);
    coneGrad.addColorStop(0, capturing ? 'rgba(255, 80, 140, 0.38)' : 'rgba(56, 232, 255, 0.36)');
    coneGrad.addColorStop(0.55, capturing ? 'rgba(139, 92, 246, 0.28)' : 'rgba(37, 99, 235, 0.26)');
    coneGrad.addColorStop(1, 'rgba(56, 232, 255, 0.08)');

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(x - topHalfW, y + 6);
    ctx.lineTo(x + topHalfW, y + 6);
    ctx.lineTo(x + botHalfW, y + len);
    ctx.lineTo(x - botHalfW, y + len);
    ctx.closePath();
    ctx.fill();

    // Animated downward-scrolling curved plasma bands
    const bandCount = 12;
    const scroll = (time * 3.6) % 1;
    for (let i = 0; i < bandCount; i++) {
      const f = (i + scroll) / bandCount;
      if (f > progress) continue;
      const py = y + 8 + f * maxLen;
      const halfW = topHalfW + (botHalfW - topHalfW) * (f / Math.max(0.05, progress));
      const hueColor =
        i % 3 === 0
          ? capturing
            ? '#ff7ab8'
            : '#7ef3ff'
          : i % 3 === 1
            ? '#38bdf8'
            : '#e0f2fe';

      ctx.strokeStyle = hueColor;
      ctx.globalAlpha = 0.45 + 0.45 * Math.sin(time * 16 + i);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(x, py, halfW * 0.92, 3.6 + f * 3, 0, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }

    // Crisp side edge beams
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = capturing ? '#ff85c0' : '#7ef3ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - topHalfW, y + 6);
    ctx.lineTo(x - botHalfW, y + len);
    ctx.moveTo(x + topHalfW, y + 6);
    ctx.lineTo(x + botHalfW, y + len);
    ctx.stroke();

    ctx.restore();
  }

  private drawBullet(b: Bullet, time: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(b.x, b.y);

    if (b.fromPlayer) {
      // Sleek Galaga vector missile (white body, red nose, blue tail fins)
      ctx.shadowColor = 'rgba(56, 232, 255, 0.75)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-1.5, -5.5, 3, 10, 1.5);
      ctx.fill();

      ctx.fillStyle = '#ff2e4c';
      ctx.beginPath();
      ctx.moveTo(0, -7.2);
      ctx.lineTo(1.7, -3.5);
      ctx.lineTo(-1.7, -3.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-2.6, 2.2, 5.2, 2.2);
    } else {
      // High-visibility spinning enemy energy orb
      const pulse = 1 + 0.18 * Math.sin(time * 28);
      ctx.shadowColor = 'rgba(255, 110, 60, 0.85)';
      ctx.shadowBlur = 7;
      ctx.fillStyle = '#ff5733';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawExplosion(exp: Explosion): void {
    const ctx = this.ctx;
    const t = Math.min(1, exp.age / exp.duration);
    const alpha = 1 - t;

    ctx.save();
    ctx.translate(exp.x, exp.y);

    // Expanding shockwave ring
    ctx.strokeStyle = exp.colors[0];
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = exp.isPlayer ? 3.2 * (1 - t * 0.6) : 2.0 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, exp.maxRadius * (0.25 + t * 0.95), 0, Math.PI * 2);
    ctx.stroke();

    // Inner starburst polygon
    const spikes = exp.isPlayer ? 12 : 8;
    const outerR = exp.maxRadius * (0.35 + Math.sin(t * Math.PI * 0.85) * 0.72);
    const innerR = outerR * 0.42;

    ctx.fillStyle = t < 0.35 ? '#ffffff' : exp.colors[Math.min(exp.colors.length - 1, Math.floor(t * exp.colors.length))];
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / spikes + t * 1.4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Secondary glowing core for player explosion
    if (exp.isPlayer && t < 0.75) {
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 2;
      ctx.globalAlpha = (1 - t / 0.75) * 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, exp.maxRadius * 0.6 * t, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(particles: Particle[]): void {
    const ctx = this.ctx;
    for (const p of particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;

      if (p.kind === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, p.size * 0.7);
        ctx.lineTo(-p.size * 0.7, p.size * 0.7);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawPopup(p: ScorePopup): void {
    const ctx = this.ctx;
    const t = p.age / p.duration;
    const alpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#04060f';
    ctx.fillText(p.text, p.x + 1, p.y - t * 14 + 1);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y - t * 14);
    ctx.restore();
  }

  /** Classic 1981 Galaga Arcade Top & Bottom HUD */
  private drawHud(state: RenderSnapshot): void {
    const ctx = this.ctx;
    ctx.save();

    // Top bar
    const blink1Up =
      state.phase === 'playing' || state.phase === 'stage_intro'
        ? Math.floor(state.time * 3.5) % 2 === 0
        : true;

    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'top';

    if (blink1Up) {
      ctx.fillStyle = '#ff3550';
      ctx.textAlign = 'left';
      ctx.fillText('1UP', 24, 8);
    }

    ctx.fillStyle = '#ff3550';
    ctx.textAlign = 'center';
    ctx.fillText('HIGH SCORE', GAME_W / 2, 8);

    ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#f8fbff';
    ctx.textAlign = 'left';
    ctx.fillText(String(state.score).padStart(2, '0'), 20, 22);

    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(state.highScore, state.score)), GAME_W / 2, 22);

    // Bottom bar: Lives (left) & Stage Flags (right)
    const bottomY = state.gameH - 20;
    const reserveLives = Math.max(0, state.lives - 1);
    const displayLives = Math.min(5, reserveLives);
    for (let i = 0; i < displayLives; i++) {
      this.drawFighter(20 + i * 20, bottomY, 0.58, 0, false, false, 0);
    }
    if (reserveLives > 5) {
      ctx.font = '800 10px ui-monospace, monospace';
      ctx.fillStyle = '#7ef3ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${reserveLives - 5}`, 20 + 5 * 20, bottomY + 1);
    }

    if (state.stage > 0) {
      this.drawStageFlags(state.stage, GAME_W - 14, bottomY + 6);
    }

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
      ctx.translate(cursorX, baseY);

      // Flag pole
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(1.5, 0);
      ctx.lineTo(1.5, -h);
      ctx.stroke();

      // Pennant shape
      if (val === 1) {
        ctx.fillStyle = '#ff2e4c';
        ctx.beginPath();
        ctx.moveTo(2, -h);
        ctx.lineTo(w, -h + 3.5);
        ctx.lineTo(2, -h + 7.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffe147';
        ctx.fillRect(2, -h + 2.5, 4.5, 2.2);
      } else if (val === 5) {
        ctx.fillStyle = '#ffe147';
        ctx.beginPath();
        ctx.moveTo(2, -h);
        ctx.lineTo(w, -h + 3.5);
        ctx.lineTo(2, -h + 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff2e4c';
        ctx.fillRect(2, -h + 2.6, 5, 2.2);
      } else {
        // 10 / 20 / 30 / 50 large crest pennant
        ctx.fillStyle = val >= 50 ? '#38e8ff' : val >= 30 ? '#a855f7' : val >= 20 ? '#22c55e' : '#ff2e4c';
        ctx.beginPath();
        ctx.moveTo(2, -h);
        ctx.lineTo(w, -h + 2);
        ctx.lineTo(w - 2.5, -h + 5);
        ctx.lineTo(w, -h + 8.5);
        ctx.lineTo(2, -h + 9.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffe147';
        ctx.font = '800 6.5px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(val), 3, -h + 1.5);
      }

      ctx.restore();
    }
  }

  private drawTitleScreen(time: number, gameH: number): void {
    const ctx = this.ctx;
    const midY = gameH * 0.5;
    const offsetY = midY - 245;
    ctx.save();

    // Iconic stylized vector GALAGO emblem
    const glow = 10 + 4 * Math.sin(time * 3);
    ctx.shadowColor = 'rgba(56, 232, 255, 0.55)';
    ctx.shadowBlur = glow;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const titleGrad = ctx.createLinearGradient(0, 82 + offsetY, 0, 134 + offsetY);
    titleGrad.addColorStop(0, '#ffe45e');
    titleGrad.addColorStop(0.5, '#ff4d6d');
    titleGrad.addColorStop(1, '#38e8ff');

    ctx.font = '900 52px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = titleGrad;
    ctx.fillText('GALAGO', GAME_W / 2, 108 + offsetY);

    ctx.shadowBlur = 0;
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.fillStyle = '#7ef3ff';
    ctx.fillText('CLASSIC VECTOR ARCADE EDITION', GAME_W / 2, 139 + offsetY);

    // Classic arcade cast & score table
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillStyle = '#ffe147';
    ctx.fillText('— SCORE ADVANCE TABLE —', GAME_W / 2, 176 + offsetY);

    const rows: { type: 'boss' | 'butterfly' | 'bee'; label: string; pts: string; y: number }[] = [
      { type: 'boss', label: 'BOSS GALAGA', pts: '150 / 400–1600', y: 208 + offsetY },
      { type: 'butterfly', label: 'BUTTERFLY', pts: '80 / 160 PTS', y: 242 + offsetY },
      { type: 'bee', label: 'BEE', pts: '50 / 100 PTS', y: 276 + offsetY },
    ];

    const flap = Math.sin(time * 5);
    for (const r of rows) {
      ctx.save();
      ctx.translate(90, r.y);
      ctx.scale(0.88, 0.88);
      if (r.type === 'boss') this.drawBossGalaga(false, flap, false);
      if (r.type === 'butterfly') this.drawButterfly(flap);
      if (r.type === 'bee') this.drawBee(flap);
      ctx.restore();

      ctx.textAlign = 'left';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#e2ecff';
      ctx.fillText(r.label, 118, r.y);

      ctx.textAlign = 'right';
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillStyle = '#7ef3ff';
      ctx.fillText(r.pts, GAME_W - 40, r.y);
    }

    // Mini fighter preview
    this.drawFighter(GAME_W / 2, 336 + offsetY, 1.4, 0, false, true, time);

    // Blinking start prompt
    if (Math.floor(time * 2.4) % 2 === 0) {
      ctx.textAlign = 'center';
      ctx.font = '800 14px ui-monospace, monospace';
      ctx.fillStyle = '#ffe147';
      ctx.fillText('TOUCH & HOLD OR SPACE TO PLAY', GAME_W / 2, 394 + offsetY);
    }

    ctx.textAlign = 'center';
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8aa0c8';
    ctx.fillText('1ST BONUS 20000 PTS  •  EVERY 70000 PTS', GAME_W / 2, 424 + offsetY);

    ctx.restore();
  }

  private drawCenterBanner(text: string, subtext: string, color: string, gameH: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 10;

    ctx.font = '900 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = color;
    ctx.fillText(text, GAME_W / 2, gameH * 0.48);

    if (subtext) {
      ctx.font = '700 12px ui-monospace, monospace';
      ctx.fillStyle = '#f8fbff';
      ctx.fillText(subtext, GAME_W / 2, gameH * 0.48 + 24);
    }
    ctx.restore();
  }

  private drawChallengeResults(state: RenderSnapshot, gameH: number): void {
    const s = state.challengeSummary;
    if (!s) return;
    const ctx = this.ctx;
    const baseY = gameH * 0.44;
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

  private drawGameOver(state: RenderSnapshot, gameH: number): void {
    const ctx = this.ctx;
    const topY = gameH * 0.5 - 112;
    ctx.save();

    ctx.fillStyle = 'rgba(3, 5, 16, 0.74)';
    ctx.fillRect(28, topY, GAME_W - 56, 224);
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.35)';
    ctx.lineWidth = 1.2;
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

  private drawPauseOverlay(gameH: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(3, 6, 18, 0.65)';
    ctx.fillRect(0, 0, GAME_W, gameH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 24px ui-monospace, monospace';
    ctx.fillStyle = '#38e8ff';
    ctx.fillText('PAUSED', GAME_W / 2, gameH / 2 - 12);
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('P 키 또는 일시정지 버튼으로 재개', GAME_W / 2, gameH / 2 + 18);
    ctx.restore();
  }
}
