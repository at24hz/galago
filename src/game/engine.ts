import {
  buildBeeDivePath,
  buildBossDivePath,
  buildButterflyDivePath,
  buildChallengePath,
  buildEntryPath,
  buildSmoothPath,
  buildTractorApproachPath,
  evaluatePath,
} from './paths';
import { GalagaSound } from './sound';
import {
  Bullet,
  ChallengeSummary,
  Enemy,
  EnemyType,
  Explosion,
  GAME_H,
  GAME_W,
  GamePhase,
  InputState,
  Particle,
  PlayerState,
  RenderSnapshot,
  ScorePopup,
  Star,
  TOUCH_ZONE_H,
} from './types';

const HIGH_SCORE_KEY = 'galago_high_score_v1';
const PLAYER_SPEED = 196;
const PLAYER_BULLET_SPEED = 675; // +50% projectile speed over classic 450
const INITIAL_LIVES = 5;

export class GalagaEngine {
  private sound: GalagaSound;
  private gameH = GAME_H;
  private safeTop = 0;
  private safeBottom = 0;

  private phase: GamePhase = 'title';
  private paused = false;
  private time = 0;

  private score = 0;
  private highScore = 20000;
  private nextExtraLifeScore = 20000;
  private lives = INITIAL_LIVES;
  private stage = 0;

  private stars: Star[] = [];
  private player: PlayerState;
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private particles: Particle[] = [];
  private explosions: Explosion[] = [];
  private popups: ScorePopup[] = [];

  private nextEnemyId = 1;
  private nextDiveGroupId = 1;

  // Stage & wave pacing
  private stageTimer = 0;
  private introTimer = 0;
  private formationTime = 0;
  private formationFormed = false;
  private lastBeatHalf = -1;
  private diveCooldown = 1.4;
  private tractorCooldown = 7.5;
  private stageClearDelay = 0;

  // Shooting & accuracy stats
  private fireCooldown = 0;
  private shotsFired = 0;
  private shotsHit = 0;

  // Banner overlay
  private bannerText = '';
  private bannerSubtext = '';
  private bannerColor = '#38e8ff';
  private bannerTimer = 0;

  // Challenging stage tracking
  private isChallenging = false;
  private challengeHits = 0;
  private challengeGroupKills = new Map<number, number>();
  private challengeSummary: ChallengeSummary | null = null;

  // Starfield scroll freeze (authentic during capture/explosion/title moments)
  private starsPaused = false;
  private pointerActive = false;

  constructor(sound: GalagaSound) {
    this.sound = sound;
    this.highScore = this.loadHighScore();
    this.player = this.createInitialPlayer();
    this.initStars();
  }

  private getPlayH(): number {
    // Keep only compact home-indicator clearance so the battlefield expands as low as possible
    const bottomReserve = Math.min(18, Math.round(this.safeBottom * 0.55));
    return Math.max(360, this.gameH - TOUCH_ZONE_H - bottomReserve);
  }

  private getPlayerY(): number {
    return this.getPlayH() - 46;
  }

  public setViewportSize(h: number, safeTop = 0, safeBottom = 0): void {
    const nextH = Math.max(540, Math.min(980, Math.round(h)));
    const nextTop = Math.max(0, Math.min(90, Math.round(safeTop)));
    const nextBot = Math.max(0, Math.min(70, Math.round(safeBottom)));
    if (nextH === this.gameH && nextTop === this.safeTop && nextBot === this.safeBottom) {
      return;
    }
    const oldPlayH = this.getPlayH();
    const oldTop = this.safeTop;
    this.gameH = nextH;
    this.safeTop = nextTop;
    this.safeBottom = nextBot;
    const newPlayH = this.getPlayH();
    const ratio = newPlayH / Math.max(1, oldPlayH);
    const deltaTop = this.safeTop - oldTop;

    this.player.y = this.getPlayerY();
    if (deltaTop !== 0) {
      for (const e of this.enemies) {
        e.baseFormY += deltaTop;
        if (e.state === 'formation') {
          e.y += deltaTop;
        }
      }
    }
    for (const s of this.stars) {
      s.y = (s.y * ratio) % newPlayH;
    }
  }

  public setPointerActive(active: boolean): void {
    this.pointerActive = active;
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: GAME_W / 2,
      y: this.getPlayerY(),
      alive: true,
      dual: false,
      invulnerableTimer: 0,
      respawnTimer: 0,
      capturedAnim: null,
      rescueAnim: null,
    };
  }

  private loadHighScore(): number {
    try {
      const raw = localStorage.getItem(HIGH_SCORE_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 20000;
      return Number.isFinite(parsed) && parsed >= 20000 ? parsed : 20000;
    } catch {
      return 20000;
    }
  }

  private saveHighScore(): void {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
    } catch {
      // Ignore private browsing quota errors
    }
  }

  private initStars(): void {
    const colors = ['#ffffff', '#7ef3ff', '#ffe147', '#ff6b8b', '#a5b4fc', '#86efac'];
    this.stars = [];
    const playH = this.getPlayH();
    for (let i = 0; i < 96; i++) {
      this.stars.push({
        x: Math.random() * GAME_W,
        y: Math.random() * playH,
        speed: 22 + Math.random() * 56,
        size: 0.7 + Math.random() * 1.15,
        color: colors[i % colors.length],
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 2.5 + Math.random() * 5.5,
      });
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setPaused(paused: boolean): boolean {
    if (this.phase === 'title' || this.phase === 'game_over') {
      this.paused = false;
      return false;
    }
    this.paused = paused;
    if (this.paused) {
      this.sound.stopTractorBeam();
    }
    return this.paused;
  }

  public togglePause(): boolean {
    return this.setPaused(!this.paused);
  }

  public quitToTitle(): void {
    this.sound.stopTractorBeam();
    this.paused = false;
    this.phase = 'title';
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.explosions = [];
    this.popups = [];
    this.challengeSummary = null;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.starsPaused = false;
    this.lives = INITIAL_LIVES;
    this.stage = 0;
    this.player = this.createInitialPlayer();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startNewGame(): void {
    this.sound.unlock();
    this.sound.stopTractorBeam();
    this.paused = false;
    this.score = 0;
    this.nextExtraLifeScore = 20000;
    this.lives = INITIAL_LIVES;
    this.stage = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.bullets = [];
    this.particles = [];
    this.explosions = [];
    this.popups = [];
    this.enemies = [];
    this.challengeSummary = null;
    this.player = this.createInitialPlayer();
    this.player.invulnerableTimer = 1.6;

    this.sound.playStartTheme();
    this.beginNextStage(true);
  }

  private beginNextStage(isFirst = false): void {
    this.stage += 1;
    this.isChallenging = this.stage >= 3 && (this.stage - 3) % 4 === 0;
    this.bullets = [];
    this.enemies = [];
    this.stageTimer = 0;
    this.formationTime = 0;
    this.formationFormed = false;
    this.stageClearDelay = 0;
    this.challengeSummary = null;
    this.challengeHits = 0;
    this.challengeGroupKills.clear();
    this.starsPaused = false;
    this.sound.stopTractorBeam();

    this.phase = 'stage_intro';
    this.introTimer = isFirst ? 3.2 : 2.1;

    if (this.isChallenging) {
      this.showBanner('CHALLENGING STAGE', `STAGE ${this.stage}`, '#38e8ff', this.introTimer);
      if (!isFirst) this.sound.playChallengingStart();
    } else {
      this.showBanner(
        isFirst ? 'PLAYER 1' : `STAGE ${this.stage}`,
        isFirst ? 'STAGE 1 — READY' : 'GET READY',
        '#38e8ff',
        this.introTimer,
      );
      if (!isFirst) this.sound.playTick(true);
    }
  }

  private showBanner(text: string, subtext: string, color: string, duration: number): void {
    this.bannerText = text;
    this.bannerSubtext = subtext;
    this.bannerColor = color;
    this.bannerTimer = duration;
  }

  private addScore(pts: number, popupX?: number, popupY?: number, popupColor = '#7ef3ff'): void {
    this.score += pts;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.saveHighScore();
    }
    if (popupX !== undefined && popupY !== undefined) {
      this.popups.push({
        x: popupX,
        y: popupY,
        text: String(pts),
        color: popupColor,
        age: 0,
        duration: 1.05,
      });
    }

    // Extra life award: 20,000, then 70,000, then every +70,000
    while (this.score >= this.nextExtraLifeScore) {
      this.lives += 1;
      this.sound.playExtraLife();
      this.popups.push({
        x: this.player.x,
        y: this.player.y - 24,
        text: '1UP!',
        color: '#ffe147',
        age: 0,
        duration: 1.4,
      });
      if (this.nextExtraLifeScore === 20000) {
        this.nextExtraLifeScore = 70000;
      } else {
        this.nextExtraLifeScore += 70000;
      }
    }
  }

  /** Classic 40-enemy Galaga Formation Layout */
  private spawnNormalStage(): void {
    this.enemies = [];
    const colSpacing = 27.5;
    const rowSpacing = 25;
    const leftX = GAME_W / 2 - 4.5 * colSpacing;
    const topY = this.safeTop + 76;

    interface SlotDef {
      type: EnemyType;
      col: number;
      row: number;
      wave: number;
      orderInWave: number;
      side: -1 | 1;
    }

    const slots: SlotDef[] = [];

    // Row 0: 4 Bosses (cols 3, 4, 5, 6) -> Wave 1
    [3, 4, 5, 6].forEach((col, i) => {
      slots.push({ type: 'boss', col, row: 0, wave: 1, orderInWave: i * 2, side: -1 });
    });

    // Row 1 & Row 2: 16 Butterflies (cols 1..8)
    // Inner 4 butterflies enter in Wave 0 (with 4 bees)
    [3, 4, 5, 6].forEach((col, i) => {
      slots.push({
        type: 'butterfly',
        col,
        row: 1,
        wave: 0,
        orderInWave: i,
        side: i < 2 ? -1 : 1,
      });
    });
    // 4 Butterflies join Bosses in Wave 1
    [3, 4, 5, 6].forEach((col, i) => {
      slots.push({ type: 'butterfly', col, row: 2, wave: 1, orderInWave: i * 2 + 1, side: -1 });
    });
    // Outer 8 Butterflies enter in Wave 2
    [1, 2, 7, 8].forEach((col, i) => {
      slots.push({ type: 'butterfly', col, row: 1, wave: 2, orderInWave: i * 2, side: 1 });
      slots.push({ type: 'butterfly', col, row: 2, wave: 2, orderInWave: i * 2 + 1, side: 1 });
    });

    // Row 3 & Row 4: 20 Bees (cols 0..9)
    // Center 4 bees in Wave 0
    [4, 5].forEach((col, i) => {
      slots.push({ type: 'bee', col, row: 3, wave: 0, orderInWave: 4 + i, side: i === 0 ? -1 : 1 });
      slots.push({ type: 'bee', col, row: 4, wave: 0, orderInWave: 6 + i, side: i === 0 ? -1 : 1 });
    });
    // Right-side 8 bees in Wave 3
    [6, 7, 8, 9].forEach((col, i) => {
      slots.push({ type: 'bee', col, row: 3, wave: 3, orderInWave: i * 2, side: 1 });
      slots.push({ type: 'bee', col, row: 4, wave: 3, orderInWave: i * 2 + 1, side: 1 });
    });
    // Left-side 8 bees in Wave 4
    [0, 1, 2, 3].forEach((col, i) => {
      slots.push({ type: 'bee', col, row: 3, wave: 4, orderInWave: i * 2, side: -1 });
      slots.push({ type: 'bee', col, row: 4, wave: 4, orderInWave: i * 2 + 1, side: -1 });
    });

    const waveStartTimes = [0.2, 2.2, 4.1, 6.0, 7.8];
    const entrySpeed = 235 + Math.min(85, (this.stage - 1) * 10);

    const playH = this.getPlayH();
    for (const s of slots) {
      const baseFormX = leftX + s.col * colSpacing;
      const baseFormY = topY + s.row * rowSpacing;
      const path = buildEntryPath(s.wave, s.side, { x: baseFormX, y: baseFormY }, playH);
      const delay = waveStartTimes[s.wave] + s.orderInWave * 0.14;
      const hp = s.type === 'boss' ? 2 : 1;

      this.enemies.push({
        id: this.nextEnemyId++,
        type: s.type,
        hp,
        maxHp: hp,
        state: 'waiting',
        x: path[0].x,
        y: path[0].y,
        vx: 0,
        vy: 0,
        angle: 0,
        gridCol: s.col,
        gridRow: s.row,
        baseFormX,
        baseFormY,
        path,
        pathT: 0,
        pathSpeed: entrySpeed,
        spawnDelay: delay,
        shotTimer: 0.45 + Math.random() * 0.65,
        shotsLeft: this.stage >= 2 ? 1 : Math.random() < 0.35 ? 1 : 0,
        diveGroupId: 0,
        escortBossId: null,
        escortCountAtLaunch: 0,
        hasCapturedFighter: false,
        capturedFighterId: null,
        beamTimer: 0,
        beamProgress: 0,
        challengeGroup: -1,
        wingPhase: Math.random() * Math.PI * 2,
        hitFlash: 0,
        diveLoopsRemaining: 0,
      });
    }

    this.diveCooldown = Math.max(0.75, 1.8 - this.stage * 0.08);
    this.tractorCooldown = 6.5;
  }

  /** Challenging Stage: 5 waves × 8 enemies = 40 enemies, no firing */
  private spawnChallengingStage(): void {
    this.enemies = [];
    const challengeIdx = Math.floor((this.stage - 3) / 4);
    const waveTypes: EnemyType[] =
      challengeIdx % 2 === 0
        ? ['bee', 'butterfly', 'scorpion', 'dragonfly', 'boss']
        : ['butterfly', 'dragonfly', 'boss', 'scorpion', 'bee'];

    const speed = 218 + Math.min(70, challengeIdx * 14);

    const playH = this.getPlayH();
    for (let w = 0; w < 5; w++) {
      const side: -1 | 1 = w % 2 === 0 ? -1 : 1;
      const path = buildChallengePath(challengeIdx, w, side, playH);
      const startTime = 0.35 + w * 2.55;
      const type = waveTypes[w];

      for (let i = 0; i < 8; i++) {
        // In Challenging Stages, every enemy dies in 1 crisp hit (authentic Galaga rule!)
        this.enemies.push({
          id: this.nextEnemyId++,
          type,
          hp: 1,
          maxHp: 1,
          state: 'waiting',
          x: path[0].x,
          y: path[0].y,
          vx: 0,
          vy: 0,
          angle: 0,
          gridCol: i,
          gridRow: w,
          baseFormX: 0,
          baseFormY: 0,
          path,
          pathT: 0,
          pathSpeed: speed,
          spawnDelay: startTime + i * 0.145,
          shotTimer: 999,
          shotsLeft: 0,
          diveGroupId: 0,
          escortBossId: null,
          escortCountAtLaunch: 0,
          hasCapturedFighter: false,
          capturedFighterId: null,
          beamTimer: 0,
          beamProgress: 0,
          challengeGroup: w,
          wingPhase: i * 0.5,
          hitFlash: 0,
          diveLoopsRemaining: 0,
        });
      }
    }
  }

  private getFormationPosition(enemy: Enemy): { x: number; y: number } {
    const cx = GAME_W / 2;
    const cy = this.safeTop + 130;
    if (!this.formationFormed) {
      const sway = Math.sin(this.formationTime * 1.45) * 18;
      return { x: enemy.baseFormX + sway, y: enemy.baseFormY };
    }
    // Iconic Galaga radial breathing pulse + subtle sway
    const breath = 1 + 0.085 * Math.sin(this.formationTime * 2.55);
    const sway = Math.sin(this.formationTime * 1.05) * 10;
    return {
      x: cx + (enemy.baseFormX - cx) * breath + sway,
      y: cy + (enemy.baseFormY - cy) * breath,
    };
  }

  public update(dt: number, input: InputState): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.time += clampedDt;

    if (this.paused) {
      input.firePressed = false;
      return;
    }

    // Update scrolling starfield
    const playH = this.getPlayH();
    if (!this.starsPaused) {
      const boost = this.phase === 'stage_intro' ? 1.85 : 1.0;
      for (const s of this.stars) {
        s.y += s.speed * boost * clampedDt;
        if (s.y > playH + 4) {
          s.y = -4;
          s.x = Math.random() * GAME_W;
        }
      }
    }

    // Update banner timer
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - clampedDt);
    }

    // Update explosions, particles, score popups
    this.updateEffects(clampedDt);

    if (this.phase === 'title') {
      if (input.firePressed) {
        input.firePressed = false;
        this.startNewGame();
      }
      return;
    }

    if (this.phase === 'game_over') {
      if (input.firePressed) {
        input.firePressed = false;
        this.startNewGame();
      }
      return;
    }

    if (this.phase === 'stage_intro') {
      this.updatePlayerMovement(clampedDt, input, false);
      this.introTimer -= clampedDt;
      if (this.introTimer <= 0) {
        this.phase = 'playing';
        if (this.isChallenging) {
          this.spawnChallengingStage();
        } else {
          this.spawnNormalStage();
        }
      }
      input.firePressed = false;
      return;
    }

    if (this.phase === 'challenge_results') {
      this.updateChallengeResults(clampedDt);
      input.firePressed = false;
      return;
    }

    if (this.phase === 'capturing') {
      this.updateCaptureSequence(clampedDt);
      input.firePressed = false;
      return;
    }

    if (this.phase === 'rescuing') {
      this.updateRescueSequence(clampedDt);
      input.firePressed = false;
      return;
    }

    if (this.phase === 'player_dead') {
      this.updateBullets(clampedDt);
      this.updateEnemies(clampedDt);
      this.player.respawnTimer -= clampedDt;
      if (this.player.respawnTimer <= 0) {
        if (this.lives <= 0) {
          this.phase = 'game_over';
          this.sound.stopTractorBeam();
        } else {
          // Wait until enemy bullets are mostly clear for fair arcade respawn
          const dangerBullets = this.bullets.some((b) => !b.fromPlayer && b.y > this.getPlayH() - 170);
          if (!dangerBullets || this.player.respawnTimer < -1.5) {
            this.player.alive = true;
            this.player.x = GAME_W / 2;
            this.player.invulnerableTimer = 2.1;
            this.phase = 'playing';
            this.showBanner('READY', '', '#38e8ff', 1.1);
          }
        }
      }
      input.firePressed = false;
      return;
    }

    // Main active 'playing' phase
    this.stageTimer += clampedDt;
    this.formationTime += clampedDt;

    this.updatePlayerMovement(clampedDt, input, true);
    this.updateBullets(clampedDt);
    this.updateEnemies(clampedDt);
    this.handleCollisions();
    this.checkStageProgression(clampedDt);

    input.firePressed = false;
  }

  private updatePlayerMovement(dt: number, input: InputState, allowFire: boolean): void {
    if (!this.player.alive) return;

    if (this.player.invulnerableTimer > 0) {
      this.player.invulnerableTimer = Math.max(0, this.player.invulnerableTimer - dt);
    }
    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }

    const halfShipW = this.player.dual ? 24 : 13;
    let moveDir = 0;
    if (input.left) moveDir -= 1;
    if (input.right) moveDir += 1;

    if (moveDir !== 0) {
      this.player.x += moveDir * PLAYER_SPEED * dt;
    } else if (input.pointerX !== null) {
      const diff = input.pointerX - this.player.x;
      const maxStep = PLAYER_SPEED * 2.4 * dt;
      if (Math.abs(diff) > 1) {
        this.player.x += Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
      }
    }

    this.player.x = Math.max(halfShipW + 4, Math.min(GAME_W - halfShipW - 4, this.player.x));

    if (!allowFire) return;

    const wantsFire = input.firePressed || ((input.fireHeld || input.autoFire) && this.fireCooldown <= 0);
    if (wantsFire && this.fireCooldown <= 0) {
      const activePlayerBullets = this.bullets.filter((b) => b.fromPlayer).length;
      const maxBullets = this.player.dual ? 6 : 3; // +50% volley capacity to match +50% fire rate
      const needed = this.player.dual ? 2 : 1;

      if (activePlayerBullets + needed <= maxBullets) {
        if (this.player.dual) {
          this.bullets.push(
            { x: this.player.x - 11.5, y: this.player.y - 14, vx: 0, vy: -PLAYER_BULLET_SPEED, fromPlayer: true, radius: 3.5 },
            { x: this.player.x + 11.5, y: this.player.y - 14, vx: 0, vy: -PLAYER_BULLET_SPEED, fromPlayer: true, radius: 3.5 },
          );
          this.shotsFired += 2;
        } else {
          this.bullets.push({
            x: this.player.x,
            y: this.player.y - 14,
            vx: 0,
            vy: -PLAYER_BULLET_SPEED,
            fromPlayer: true,
            radius: 3.5,
          });
          this.shotsFired += 1;
        }
        this.sound.playShot(this.player.dual);
        this.fireCooldown = input.firePressed ? 0.05 : 0.11; // +50% faster fire cadence
      }
    }
  }

  private updateBullets(dt: number): void {
    const playH = this.getPlayH();
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -16 || b.y > playH + 8 || b.x < -16 || b.x > GAME_W + 16) {
        this.bullets.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    // Check whether all normal-stage enemies have entered formation
    if (!this.isChallenging && !this.formationFormed && this.enemies.length > 0) {
      const stillEntering = this.enemies.some(
        (e) => e.state === 'waiting' || e.state === 'entering',
      );
      if (!stillEntering) {
        this.formationFormed = true;
      }
    }

    // Subtle Galaga formation pulse heartbeat
    if (!this.isChallenging && this.formationFormed && this.phase === 'playing') {
      const beatHalf = Math.floor(this.formationTime * 1.65);
      if (beatHalf !== this.lastBeatHalf) {
        this.lastBeatHalf = beatHalf;
        if (this.enemies.some((e) => e.state === 'formation')) {
          this.sound.playFormationBeat(beatHalf);
        }
      }
    }

    // Launch diving squadrons & tractor beams once enemies are in formation
    if (!this.isChallenging && this.phase === 'playing' && this.player.alive) {
      const formationReady = this.enemies.some((e) => e.state === 'formation');
      if (formationReady) {
        this.diveCooldown -= dt;
        this.tractorCooldown -= dt;

        if (this.diveCooldown <= 0) {
          this.launchDiveSquadron();
          const remaining = this.enemies.length;
          // Classic Galaga "frenzy" when <= 6 enemies remain!
          const frenzyFactor = remaining <= 6 ? 0.45 : remaining <= 14 ? 0.72 : 1.0;
          const baseCd = Math.max(0.55, 1.75 - this.stage * 0.075);
          this.diveCooldown = baseCd * frenzyFactor;
        }

        if (this.tractorCooldown <= 0) {
          if (this.tryLaunchTractorBeam()) {
            this.tractorCooldown = Math.max(9, 15 - this.stage * 0.4);
          } else {
            this.tractorCooldown = 3.5;
          }
        }
      }
    }

    let anyBeamActive = false;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.state === 'waiting') {
        if (this.stageTimer >= e.spawnDelay) {
          e.state = this.isChallenging ? 'challenge_fly' : 'entering';
          e.pathT = 0;
        }
        continue;
      }

      if (e.state === 'challenge_fly') {
        e.pathT += e.pathSpeed * dt;
        const pos = evaluatePath(e.path, e.pathT);
        e.x = pos.x;
        e.y = pos.y;
        e.angle = pos.angle;
        if (pos.done) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.state === 'entering') {
        e.pathT += e.pathSpeed * dt;
        const pos = evaluatePath(e.path, e.pathT);
        e.x = pos.x;
        e.y = pos.y;
        e.angle = pos.angle;

        // Occasional entry-wave fire on higher stages
        if (e.shotsLeft > 0 && e.y > 90 && e.y < 290 && this.player.alive) {
          e.shotTimer -= dt;
          if (e.shotTimer <= 0) {
            this.fireEnemyBullet(e);
            e.shotsLeft--;
            e.shotTimer = 0.6;
          }
        }

        if (pos.done) {
          e.state = 'formation';
          e.angle = 0;
        }
        continue;
      }

      if (e.state === 'formation') {
        const target = this.getFormationPosition(e);
        e.x += (target.x - e.x) * Math.min(1, dt * 11);
        e.y += (target.y - e.y) * Math.min(1, dt * 11);
        e.angle *= Math.max(0, 1 - dt * 12);

        // If this is a captured fighter docked above a boss, follow its boss
        if (e.type === 'captured_fighter' && e.escortBossId !== null) {
          const boss = this.enemies.find((b) => b.id === e.escortBossId);
          if (boss) {
            e.x = boss.x;
            e.y = boss.y - 22;
            e.angle = 0;
          } else {
            // Boss destroyed while in formation -> captured fighter becomes rogue diver!
            e.escortBossId = null;
            this.startEnemyDive(e);
          }
        }
        continue;
      }

      if (e.state === 'diving') {
        e.pathT += e.pathSpeed * dt;
        const pos = evaluatePath(e.path, e.pathT);
        e.x = pos.x;
        e.y = pos.y;
        e.angle = pos.angle;

        // Fire aimed enemy shots during dive
        const playH = this.getPlayH();
        if (e.shotsLeft > 0 && e.y > 120 && e.y < playH - 130 && this.player.alive && this.phase === 'playing') {
          e.shotTimer -= dt;
          if (e.shotTimer <= 0) {
            this.fireEnemyBullet(e);
            e.shotsLeft--;
            e.shotTimer = 0.36;
          }
        }

        if (pos.done) {
          if (e.y > playH + 8) {
            // Exited bottom -> either repeat dive in frenzy or re-enter smoothly from top
            if (e.diveLoopsRemaining > 0 && this.player.alive && this.phase === 'playing') {
              e.diveLoopsRemaining--;
              e.x = Math.max(36, Math.min(GAME_W - 36, this.player.x + (Math.random() - 0.5) * 140));
              e.y = -24;
              e.path = buildButterflyDivePath({ x: e.x, y: e.y }, this.player.x, playH);
              e.pathT = 0;
              e.shotsLeft = 1;
              e.shotTimer = 0.4;
            } else {
              e.state = 'returning';
              e.x = e.baseFormX;
              e.y = -24;
              e.angle = Math.PI;
            }
          } else {
            // Bee looped right back to formation
            e.state = 'formation';
            e.angle = 0;
          }
        }
        continue;
      }

      if (e.state === 'tractor_approach') {
        e.pathT += e.pathSpeed * dt;
        const pos = evaluatePath(e.path, e.pathT);
        e.x = pos.x;
        e.y = pos.y;
        e.angle = pos.angle;
        if (pos.done) {
          e.state = 'tractor_beaming';
          e.angle = 0;
          e.beamTimer = 3.2;
          e.beamProgress = 0;
          this.sound.startTractorBeam();
        }
        continue;
      }

      if (e.state === 'tractor_beaming') {
        anyBeamActive = true;
        e.angle = 0;
        e.beamTimer -= dt;
        if (e.beamTimer > 0.55) {
          e.beamProgress = Math.min(1, e.beamProgress + dt * 2.2);
        } else {
          e.beamProgress = Math.max(0, e.beamProgress - dt * 2.2);
        }

        // Check if single player fighter enters the active Tractor Beam!
        if (
          this.phase === 'playing' &&
          this.player.alive &&
          !this.player.dual &&
          this.player.invulnerableTimer <= 0 &&
          e.beamProgress > 0.78 &&
          Math.abs(this.player.x - e.x) < 28
        ) {
          this.beginFighterCapture(e);
          return;
        }

        if (e.beamTimer <= 0) {
          this.sound.stopTractorBeam();
          e.state = 'tractor_return';
          const target = this.getFormationPosition(e);
          e.path = buildSmoothPath([
            { x: e.x, y: e.y },
            { x: e.x, y: e.y - 80 },
            target,
          ]);
          e.pathT = 0;
          e.pathSpeed = 160;
        }
        continue;
      }

      if (e.state === 'tractor_return') {
        e.pathT += e.pathSpeed * dt;
        const pos = evaluatePath(e.path, e.pathT);
        e.x = pos.x;
        e.y = pos.y;
        e.angle = pos.angle;
        if (pos.done) {
          e.state = 'formation';
          e.angle = 0;
        }
        continue;
      }

      if (e.state === 'returning') {
        const target = this.getFormationPosition(e);
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const dist = Math.hypot(dx, dy);
        const spd = 175 * dt;
        if (dist <= spd + 2) {
          e.x = target.x;
          e.y = target.y;
          e.angle = 0;
          e.state = 'formation';
        } else {
          e.x += (dx / dist) * spd;
          e.y += (dy / dist) * spd;
          e.angle = Math.atan2(dy, dx) + Math.PI / 2;
        }
      }
    }

    if (!anyBeamActive && this.phase === 'playing') {
      this.sound.stopTractorBeam();
    }
  }

  private tryLaunchTractorBeam(): boolean {
    if (this.player.dual || !this.player.alive) return false;
    // Only one tractor beam at a time
    const busy = this.enemies.some(
      (e) =>
        e.state === 'tractor_approach' ||
        e.state === 'tractor_beaming' ||
        e.state === 'tractor_capturing',
    );
    if (busy) return false;

    const candidates = this.enemies.filter(
      (e) => e.type === 'boss' && e.state === 'formation' && !e.hasCapturedFighter,
    );
    if (candidates.length === 0) return false;

    const boss = candidates[Math.floor(Math.random() * candidates.length)];
    const targetX = Math.max(66, Math.min(GAME_W - 66, this.player.x + (Math.random() - 0.5) * 40));
    boss.state = 'tractor_approach';
    boss.path = buildTractorApproachPath({ x: boss.x, y: boss.y }, targetX, this.getPlayH());
    boss.pathT = 0;
    boss.pathSpeed = 195 + Math.min(50, this.stage * 5);
    this.sound.playDive();
    return true;
  }

  private launchDiveSquadron(): void {
    const activeDivers = this.enemies.filter(
      (e) => e.state === 'diving' || e.state === 'tractor_approach' || e.state === 'tractor_beaming',
    ).length;
    const maxDivers = Math.min(7, 2 + Math.floor(this.stage * 0.7));
    if (activeDivers >= maxDivers) return;

    const ready = this.enemies.filter(
      (e) => e.state === 'formation' && e.type !== 'captured_fighter',
    );
    if (ready.length === 0) return;

    // Prefer launching a Boss with captured fighter or with escorts ~35% of the time
    const readyBosses = ready.filter((e) => e.type === 'boss');
    const capturedBoss = readyBosses.find((b) => b.hasCapturedFighter);

    if (capturedBoss && Math.random() < 0.55) {
      this.launchBossWithEscorts(capturedBoss);
      return;
    }

    if (readyBosses.length > 0 && Math.random() < 0.34) {
      const boss = readyBosses[Math.floor(Math.random() * readyBosses.length)];
      this.launchBossWithEscorts(boss);
      return;
    }

    const nonBosses = ready.filter((e) => e.type !== 'boss');
    const pool = nonBosses.length > 0 ? nonBosses : ready;
    const leader = pool[Math.floor(Math.random() * pool.length)];
    this.startEnemyDive(leader);

    // Pair up a second diver on stage 2+
    if (pool.length > 1 && (this.stage >= 2 || Math.random() < 0.45)) {
      const partner = pool.find((e) => e.id !== leader.id && e.type === leader.type);
      if (partner) {
        this.startEnemyDive(partner);
      }
    }
  }

  private launchBossWithEscorts(boss: Enemy): void {
    const groupId = this.nextDiveGroupId++;
    const basePath = buildBossDivePath({ x: boss.x, y: boss.y }, this.player.x, this.getPlayH());
    const diveSpeed = 195 + Math.min(85, this.stage * 9);

    boss.state = 'diving';
    boss.path = basePath;
    boss.pathT = 0;
    boss.pathSpeed = diveSpeed;
    boss.diveGroupId = groupId;
    boss.shotsLeft = Math.min(3, 1 + Math.floor(this.stage / 2));
    boss.shotTimer = 0.35;
    boss.diveLoopsRemaining = this.enemies.length <= 5 ? 1 : 0;

    // Find up to 2 nearby formation butterflies as escorts
    const butterflies = this.enemies
      .filter((e) => e.type === 'butterfly' && e.state === 'formation')
      .sort((a, b) => Math.abs(a.x - boss.x) - Math.abs(b.x - boss.x))
      .slice(0, 2);

    boss.escortCountAtLaunch = butterflies.length;

    butterflies.forEach((escort, idx) => {
      const offsetX = idx === 0 ? -24 : 24;
      const offsetY = 20;
      escort.state = 'diving';
      escort.path = basePath.map((p) => ({ x: p.x + offsetX, y: p.y + offsetY }));
      escort.pathT = 0;
      escort.pathSpeed = diveSpeed;
      escort.diveGroupId = groupId;
      escort.escortBossId = boss.id;
      escort.shotsLeft = 1;
      escort.shotTimer = 0.55 + idx * 0.2;
      escort.diveLoopsRemaining = 0;
    });

    // If Boss holds a captured red fighter, launch it directly above the Boss!
    if (boss.hasCapturedFighter && boss.capturedFighterId !== null) {
      const cap = this.enemies.find((e) => e.id === boss.capturedFighterId);
      if (cap) {
        cap.state = 'diving';
        cap.path = basePath.map((p) => ({ x: p.x, y: p.y - 22 }));
        cap.pathT = 0;
        cap.pathSpeed = diveSpeed;
        cap.diveGroupId = groupId;
        cap.escortBossId = boss.id;
        cap.shotsLeft = 1;
        cap.shotTimer = 0.5;
      }
    }

    this.sound.playDive();
  }

  private startEnemyDive(e: Enemy): void {
    const diveSpeed = 200 + Math.min(90, this.stage * 10);
    e.state = 'diving';
    const playH = this.getPlayH();
    e.path =
      e.type === 'bee'
        ? buildBeeDivePath({ x: e.x, y: e.y }, this.player.x, playH)
        : buildButterflyDivePath({ x: e.x, y: e.y }, this.player.x, playH);
    e.pathT = 0;
    e.pathSpeed = diveSpeed;
    e.shotsLeft = Math.min(2, 1 + Math.floor(this.stage / 3));
    e.shotTimer = 0.35 + Math.random() * 0.35;
    e.diveLoopsRemaining = this.enemies.length <= 5 ? 1 : 0;
    this.sound.playDive();
  }

  private fireEnemyBullet(e: Enemy): void {
    const dx = this.player.x - e.x;
    const dy = this.player.y - e.y;
    // Slight arcade inaccuracy so bullets can be dodged cleanly
    const spread = (Math.random() - 0.5) * 0.16;
    const baseAngle = Math.atan2(dy, dx) + spread;
    const speed = 175 + Math.min(95, this.stage * 9);
    this.bullets.push({
      x: e.x,
      y: e.y + 8,
      vx: Math.cos(baseAngle) * speed,
      vy: Math.max(90, Math.sin(baseAngle) * speed),
      fromPlayer: false,
      radius: 3.1,
    });
  }

  private beginFighterCapture(boss: Enemy): void {
    this.phase = 'capturing';
    this.starsPaused = true;
    this.bullets = [];
    this.player.alive = false;
    boss.state = 'tractor_capturing';

    this.player.capturedAnim = {
      active: true,
      x: this.player.x,
      y: this.player.y,
      angle: 0,
      targetX: boss.x,
      targetY: boss.y - 22,
      bossId: boss.id,
      progress: 0,
    };

    this.showBanner('FIGHTER CAPTURED', '', '#ff3550', 2.4);
    this.sound.playCaptured();
  }

  private updateCaptureSequence(dt: number): void {
    const ca = this.player.capturedAnim;
    if (!ca || !ca.active) {
      this.phase = 'playing';
      return;
    }

    const boss = this.enemies.find((e) => e.id === ca.bossId);
    ca.progress += dt * 0.52;
    ca.angle += dt * 16;

    const playerY = this.getPlayerY();
    if (boss) {
      ca.x += (boss.x - ca.x) * Math.min(1, dt * 6);
      ca.y = playerY + (boss.y - 22 - playerY) * Math.min(1, ca.progress);
    }

    if (ca.progress >= 1.15) {
      this.player.capturedAnim = null;
      this.starsPaused = false;

      if (boss) {
        // Attach captured red fighter enemy above the Boss
        const capId = this.nextEnemyId++;
        boss.hasCapturedFighter = true;
        boss.capturedFighterId = capId;
        boss.state = 'tractor_return';
        const target = this.getFormationPosition(boss);
        boss.path = buildSmoothPath([
          { x: boss.x, y: boss.y },
          { x: boss.x, y: boss.y - 75 },
          target,
        ]);
        boss.pathT = 0;
        boss.pathSpeed = 165;

        this.enemies.push({
          id: capId,
          type: 'captured_fighter',
          hp: 1,
          maxHp: 1,
          state: 'formation',
          x: boss.x,
          y: boss.y - 22,
          vx: 0,
          vy: 0,
          angle: 0,
          gridCol: boss.gridCol,
          gridRow: -1,
          baseFormX: boss.baseFormX,
          baseFormY: boss.baseFormY - 22,
          path: [],
          pathT: 0,
          pathSpeed: 180,
          spawnDelay: 0,
          shotTimer: 1,
          shotsLeft: 0,
          diveGroupId: 0,
          escortBossId: boss.id,
          escortCountAtLaunch: 0,
          hasCapturedFighter: false,
          capturedFighterId: null,
          beamTimer: 0,
          beamProgress: 0,
          challengeGroup: -1,
          wingPhase: 0,
          hitFlash: 0,
          diveLoopsRemaining: 0,
        });
      }

      // Lose the captured fighter's life slot
      this.lives -= 1;
      if (this.lives <= 0) {
        this.phase = 'game_over';
      } else {
        this.player.alive = true;
        this.player.dual = false;
        this.player.x = GAME_W / 2;
        this.player.invulnerableTimer = 2.0;
        this.phase = 'playing';
        this.showBanner('READY', '', '#38e8ff', 1.2);
      }
    }
  }

  private beginFighterRescue(startX: number, startY: number): void {
    this.phase = 'rescuing';
    this.bullets = [];
    this.player.rescueAnim = {
      active: true,
      x: startX,
      y: startY,
      angle: 0,
      stage: 'spin',
      timer: 0,
    };
    this.showBanner('DUAL FIGHTER!', 'FIGHTER RESCUED', '#ffe147', 2.4);
    this.sound.playRescueFanfare();
  }

  private updateRescueSequence(dt: number): void {
    const ra = this.player.rescueAnim;
    if (!ra || !ra.active) {
      this.phase = 'playing';
      return;
    }

    ra.timer += dt;

    if (ra.stage === 'spin') {
      ra.angle += dt * 15;
      if (ra.timer > 0.75) {
        ra.stage = 'descend';
        ra.angle = 0;
      }
    } else if (ra.stage === 'descend') {
      // Player smoothly slides to center-left while rescued ship descends beside it
      const center = Math.max(44, Math.min(GAME_W - 44, this.player.x));
      this.player.x += (center - 11.5 - this.player.x) * Math.min(1, dt * 6);
      const playerY = this.getPlayerY();
      const targetX = center + 11.5;
      const dx = targetX - ra.x;
      const dy = playerY - ra.y;
      const dist = Math.hypot(dx, dy);
      const step = 195 * dt;
      if (dist <= step + 2) {
        ra.x = targetX;
        ra.y = playerY;
        ra.stage = 'dock';
        ra.timer = 0;
      } else {
        ra.x += (dx / dist) * step;
        ra.y += (dy / dist) * step;
      }
    } else {
      // Brief triumphant pause then activate Dual Fighter!
      if (ra.timer > 0.55) {
        const midX = (this.player.x + ra.x) * 0.5;
        this.player.x = Math.max(28, Math.min(GAME_W - 28, midX));
        this.player.dual = true;
        this.player.invulnerableTimer = 1.6;
        this.player.rescueAnim = null;
        this.phase = 'playing';
      }
    }
  }

  private handleCollisions(): void {
    // 1. Player bullets vs Enemies
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      if (!b.fromPlayer) continue;

      let hit = false;
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        if (e.state === 'waiting') continue;

        const hitRadius = e.type === 'boss' ? 14 : 11.5;
        if (Math.hypot(b.x - e.x, b.y - e.y) <= hitRadius + b.radius) {
          this.bullets.splice(bi, 1);
          this.shotsHit += 1;
          hit = true;
          this.damageEnemy(ei);
          break;
        }
      }
      if (hit) continue;
    }

    if (!this.player.alive || this.player.invulnerableTimer > 0) return;

    const shipCenters = this.player.dual
      ? [
          { x: this.player.x - 11.5, side: -1 },
          { x: this.player.x + 11.5, side: 1 },
        ]
      : [{ x: this.player.x, side: 0 }];

    // 2. Enemy bullets vs Player
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      if (b.fromPlayer) continue;

      for (const s of shipCenters) {
        if (Math.hypot(b.x - s.x, b.y - this.player.y) < 10.5 + b.radius) {
          this.bullets.splice(bi, 1);
          this.hitPlayer(s.x, s.side);
          return;
        }
      }
    }

    // 3. Diving Enemies vs Player
    for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
      const e = this.enemies[ei];
      if (e.state === 'waiting') continue;
      for (const s of shipCenters) {
        if (Math.hypot(e.x - s.x, e.y - this.player.y) < 17) {
          this.destroyEnemy(ei, false);
          this.hitPlayer(s.x, s.side);
          return;
        }
      }
    }
  }

  private damageEnemy(index: number): void {
    const e = this.enemies[index];
    e.hp -= 1;

    if (e.hp > 0) {
      // Boss Galaga 1st hit -> green to blue armor crack!
      e.hitFlash = 0.14;
      this.sound.playBossArmorHit();
      this.spawnSparks(e.x, e.y, '#7ef3ff', 10);
      return;
    }

    this.destroyEnemy(index, true);
  }

  private destroyEnemy(index: number, awardPoints: boolean): void {
    const e = this.enemies[index];
    this.enemies.splice(index, 1);

    if (e.state === 'tractor_beaming') {
      this.sound.stopTractorBeam();
    }

    // Check if this Boss was diving with a captured fighter -> RESCUE!
    if (e.type === 'boss' && e.hasCapturedFighter && e.capturedFighterId !== null) {
      const capIdx = this.enemies.findIndex((c) => c.id === e.capturedFighterId);
      if (capIdx !== -1) {
        const cap = this.enemies[capIdx];
        if (e.state === 'diving') {
          // Rescued!
          this.enemies.splice(capIdx, 1);
          this.spawnEnemyExplosion(e);
          this.sound.playEnemyDestroy('boss');
          if (awardPoints) this.addScore(400, e.x, e.y, '#ffe147');
          this.beginFighterRescue(cap.x, cap.y);
          return;
        } else {
          // Boss killed in formation -> captured fighter turns rogue!
          cap.escortBossId = null;
        }
      }
    }

    // If a captured fighter itself was shot by mistake, clear its Boss's reference
    if (e.type === 'captured_fighter' && e.escortBossId !== null) {
      const boss = this.enemies.find((b) => b.id === e.escortBossId);
      if (boss) {
        boss.hasCapturedFighter = false;
        boss.capturedFighterId = null;
      }
    }

    this.spawnEnemyExplosion(e);
    const soundKind =
      e.type === 'boss'
        ? 'boss'
        : e.type === 'scorpion' || e.type === 'dragonfly'
          ? 'special'
          : e.type === 'butterfly'
            ? 'butterfly'
            : 'bee';
    this.sound.playEnemyDestroy(soundKind);

    if (!awardPoints) return;

    if (this.isChallenging) {
      this.challengeHits += 1;
      this.addScore(100);
      if (e.challengeGroup >= 0) {
        const count = (this.challengeGroupKills.get(e.challengeGroup) ?? 0) + 1;
        this.challengeGroupKills.set(e.challengeGroup, count);
        if (count === 8) {
          const groupBonus = e.challengeGroup === 4 ? 1600 : 1000;
          this.addScore(groupBonus, e.x, e.y, '#ffe147');
          this.sound.playTick(true);
        }
      }
      return;
    }

    // Classic 1981 Galaga Scoring Rules
    const inDive = e.state !== 'formation';
    if (e.type === 'bee') {
      this.addScore(inDive ? 100 : 50);
    } else if (e.type === 'butterfly') {
      this.addScore(inDive ? 160 : 80);
    } else if (e.type === 'captured_fighter') {
      this.addScore(1000, e.x, e.y, '#ff6b8b');
    } else if (e.type === 'boss') {
      if (!inDive) {
        this.addScore(150);
      } else {
        const pts =
          e.escortCountAtLaunch >= 2 ? 1600 : e.escortCountAtLaunch === 1 ? 800 : 400;
        this.addScore(pts, e.x, e.y, pts >= 1600 ? '#ffe147' : '#7ef3ff');
      }
    } else {
      this.addScore(160);
    }
  }

  private hitPlayer(hitX: number, hitSide: number): void {
    this.spawnPlayerExplosion(hitX, this.player.y);
    this.sound.playPlayerExplosion();

    if (this.player.dual) {
      // Only the hit ship explodes; surviving ship stays active!
      this.player.dual = false;
      this.player.x = hitSide < 0 ? this.player.x + 11.5 : this.player.x - 11.5;
      this.player.invulnerableTimer = 1.8;
      return;
    }

    this.player.alive = false;
    this.lives -= 1;
    this.phase = 'player_dead';
    this.player.respawnTimer = 2.0;
  }

  private checkStageProgression(dt: number): void {
    if (this.enemies.length > 0) return;

    if (this.isChallenging) {
      this.stageClearDelay += dt;
      if (this.stageClearDelay >= 0.85) {
        const perfect = this.challengeHits >= 40;
        this.challengeSummary = {
          hits: this.challengeHits,
          total: 40,
          bonus: perfect ? 10000 : this.challengeHits * 100,
          perfect,
          displayedHits: 0,
          timer: 0,
          phase: 'hits',
        };
        this.phase = 'challenge_results';
      }
      return;
    }

    this.stageClearDelay += dt;
    if (this.stageClearDelay >= 1.1) {
      this.beginNextStage(false);
    }
  }

  private updateChallengeResults(dt: number): void {
    const s = this.challengeSummary;
    if (!s) {
      this.beginNextStage(false);
      return;
    }

    s.timer += dt;

    if (s.phase === 'hits') {
      const targetDisplay = Math.min(s.hits, Math.floor(s.timer * 32));
      if (targetDisplay > s.displayedHits) {
        s.displayedHits = targetDisplay;
        if (s.displayedHits % 2 === 0 || s.displayedHits === s.hits) {
          this.sound.playTick(false);
        }
      }
      if (s.displayedHits >= s.hits && s.timer > Math.max(0.9, s.hits / 32 + 0.45)) {
        s.phase = 'bonus';
        s.timer = 0;
        this.addScore(s.bonus);
        if (s.perfect) {
          this.sound.playPerfectFanfare();
        } else {
          this.sound.playTick(true);
        }
      }
    } else if (s.phase === 'bonus') {
      if (s.timer > (s.perfect ? 3.2 : 2.1)) {
        this.beginNextStage(false);
      }
    }
  }

  private spawnEnemyExplosion(e: Enemy): void {
    const palette =
      e.type === 'boss'
        ? ['#ffffff', '#ffe147', '#22df62', '#38e8ff', '#ff3550']
        : e.type === 'butterfly'
          ? ['#ffffff', '#ff3550', '#ffe147', '#38bdf8']
          : ['#ffffff', '#ffe147', '#3b82f6', '#ff3550'];

    this.explosions.push({
      x: e.x,
      y: e.y,
      age: 0,
      duration: e.type === 'boss' ? 0.5 : 0.38,
      maxRadius: e.type === 'boss' ? 28 : 20,
      isPlayer: false,
      colors: palette,
    });
    this.spawnPixelShatter(e.x, e.y, palette, e.type === 'boss' ? 30 : 20, 145);
  }

  private spawnPlayerExplosion(x: number, y: number): void {
    const palette = ['#ffffff', '#ff3550', '#ffe147', '#38bdf8', '#ff7b00'];
    this.explosions.push({
      x,
      y,
      age: 0,
      duration: 0.78,
      maxRadius: 44,
      isPlayer: true,
      colors: palette,
    });
    this.spawnPixelShatter(x, y, palette, 46, 175);
  }

  private spawnPixelShatter(
    x: number,
    y: number,
    colors: string[],
    count: number,
    maxSpeed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      // Slightly quantized 16-direction retro burst + organic jitter
      const sector = (Math.floor(Math.random() * 16) / 16) * Math.PI * 2;
      const a = sector + (Math.random() - 0.5) * 0.28;
      const spd = 28 + Math.random() * maxSpeed;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.42,
        color: colors[i % colors.length],
        size: i % 3 === 0 ? 3 : 2,
        kind: 'spark',
        angle: 0,
        spin: 0,
      });
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    this.spawnPixelShatter(x, y, [color, '#ffffff', '#ffe147'], count, 120);
  }

  private updateEffects(dt: number): void {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].age += dt;
      if (this.explosions[i].age >= this.explosions[i].duration) {
        this.explosions.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.angle += p.spin * dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      if (this.popups[i].age >= this.popups[i].duration) {
        this.popups.splice(i, 1);
      }
    }
  }

  public getSnapshot(): RenderSnapshot {
    const beamingBoss = this.enemies.find(
      (e) => e.state === 'tractor_beaming' || e.state === 'tractor_capturing',
    );

    return {
      gameH: this.gameH,
      playH: this.getPlayH(),
      safeTop: this.safeTop,
      safeBottom: this.safeBottom,
      phase: this.phase,
      paused: this.paused,
      pointerActive: this.pointerActive,
      time: this.time,
      score: this.score,
      highScore: this.highScore,
      lives: this.lives,
      stage: this.stage,
      isChallenging: this.isChallenging,
      stars: this.stars,
      player: this.player,
      enemies: this.enemies,
      bullets: this.bullets,
      particles: this.particles,
      explosions: this.explosions,
      popups: this.popups,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      bannerColor: this.bannerColor,
      bannerTimer: this.bannerTimer,
      challengeSummary: this.challengeSummary,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      formationBeat: (this.formationTime * 0.825) % 1,
      tractorBeamActive: beamingBoss
        ? {
            x: beamingBoss.x,
            y: beamingBoss.y,
            progress: beamingBoss.state === 'tractor_capturing' ? 1 : beamingBoss.beamProgress,
            capturing: beamingBoss.state === 'tractor_capturing',
          }
        : null,
    };
  }
}
