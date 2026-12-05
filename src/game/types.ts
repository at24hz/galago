export const GAME_W = 340;
export const GAME_H = 580;
export const TOUCH_ZONE_H = 104;

export type EnemyType = 'boss' | 'butterfly' | 'bee' | 'scorpion' | 'dragonfly' | 'captured_fighter';

export type EnemyState =
  | 'waiting'
  | 'entering'
  | 'formation'
  | 'diving'
  | 'tractor_approach'
  | 'tractor_beaming'
  | 'tractor_capturing'
  | 'tractor_return'
  | 'returning'
  | 'challenge_fly';

export type GamePhase =
  | 'title'
  | 'stage_intro'
  | 'playing'
  | 'capturing'
  | 'rescuing'
  | 'player_dead'
  | 'challenge_results'
  | 'game_over';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  color: string;
  twinklePhase: number;
  twinkleSpeed: number;
}

export interface PlayerState {
  x: number;
  y: number;
  alive: boolean;
  dual: boolean;
  invulnerableTimer: number;
  respawnTimer: number;
  capturedAnim: {
    active: boolean;
    x: number;
    y: number;
    angle: number;
    targetX: number;
    targetY: number;
    bossId: number;
    progress: number;
  } | null;
  rescueAnim: {
    active: boolean;
    x: number;
    y: number;
    angle: number;
    stage: 'spin' | 'descend' | 'dock';
    timer: number;
  } | null;
}

export interface Enemy {
  id: number;
  type: EnemyType;
  hp: number;
  maxHp: number;
  state: EnemyState;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // radians, 0 = facing up/north in local draw, or standard orientation
  // Formation grid coordinates
  gridCol: number;
  gridRow: number;
  baseFormX: number;
  baseFormY: number;
  // Path spline tracking
  path: Vec2[];
  pathT: number;
  pathSpeed: number;
  spawnDelay: number;
  // Combat & attack tracking
  shotTimer: number;
  shotsLeft: number;
  diveGroupId: number;
  escortBossId: number | null;
  escortCountAtLaunch: number;
  hasCapturedFighter: boolean;
  capturedFighterId: number | null;
  // Tractor beam timers
  beamTimer: number;
  beamProgress: number; // 0..1 extension
  // Challenging stage group tracking
  challengeGroup: number;
  // Wing animation offset
  wingPhase: number;
  // Visual flash on armor hit
  hitFlash: number;
  // Repeat dive loop count on higher stages
  diveLoopsRemaining: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  radius: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind: 'shard' | 'spark' | 'ring';
  angle: number;
  spin: number;
}

export interface Explosion {
  x: number;
  y: number;
  age: number;
  duration: number;
  maxRadius: number;
  isPlayer: boolean;
  colors: string[];
}

export interface ScorePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  fireHeld: boolean;
  firePressed: boolean;
  autoFire: boolean;
  pointerX: number | null;
}

export interface ChallengeSummary {
  hits: number;
  total: number;
  bonus: number;
  perfect: boolean;
  displayedHits: number;
  timer: number;
  phase: 'hits' | 'bonus' | 'done';
}

export interface RenderSnapshot {
  gameH: number;
  playH: number;
  safeTop: number;
  safeBottom: number;
  phase: GamePhase;
  paused: boolean;
  pointerActive: boolean;
  time: number;
  score: number;
  highScore: number;
  lives: number;
  stage: number;
  isChallenging: boolean;
  stars: Star[];
  player: PlayerState;
  enemies: Enemy[];
  bullets: Bullet[];
  particles: Particle[];
  explosions: Explosion[];
  popups: ScorePopup[];
  bannerText: string;
  bannerSubtext: string;
  bannerColor: string;
  bannerTimer: number;
  challengeSummary: ChallengeSummary | null;
  shotsFired: number;
  shotsHit: number;
  formationBeat: number;
  tractorBeamActive: {
    x: number;
    y: number;
    progress: number;
    capturing: boolean;
  } | null;
}
