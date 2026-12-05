// Authentic 1981 Galaga-inspired crisp pixel-art sprite matrices & shatter explosion frames

export type PixelSprite = string[];
export type Palette = Record<string, string>;

/** Classic Galaga Fighter (15x16) */
export const FIGHTER_SPRITE: PixelSprite = [
  '.......W.......',
  '.......W.......',
  '.......W.......',
  '......WWW......',
  '......WWW......',
  '......WBW......',
  '...R..WBW..R...',
  '...W..WRW..W...',
  'R..W.WWWWW.W..R',
  'W..WWWRWRWWW..W',
  'W.WWWWWRWWWWW.W',
  'WWWWWWWRWWWWWWW',
  'WWWW.WWWWW.WWWW',
  'WW...WWWWW...WW',
  'W....W...W....W',
  '.....W...W.....',
];

export const FIGHTER_PALETTE: Palette = {
  W: '#f4f8ff',
  R: '#ff2e4c',
  B: '#38bdf8',
};

export const CAPTURED_FIGHTER_PALETTE: Palette = {
  W: '#ff3855',
  R: '#ffe147',
  B: '#7ef3ff',
};

/** Boss Galaga Frame 0 (Wings Spread, 15x16) */
export const BOSS_FRAME_0: PixelSprite = [
  '....Y.....Y....',
  '...YY.....YY...',
  '....YG...GY....',
  '...GGGGGGGGG...',
  '..GGYGGGGGYGG..',
  '..GGRGGGGGRGG..',
  '.GGGGYYYYYGGGG.',
  'GG.GGGYGYGGG.GG',
  'GG.GGGGGGGGG.GG',
  'GGGG.GGYGG.GGGG',
  'GG.G.GGGGG.G.GG',
  'GG...G.G.G...GG',
  '.G...G.G.G...G.',
  '.....G...G.....',
  '....GG...GG....',
  '...............',
];

/** Boss Galaga Frame 1 (Wings Folded, 15x16) */
export const BOSS_FRAME_1: PixelSprite = [
  '....Y.....Y....',
  '...YY.....YY...',
  '....YG...GY....',
  '...GGGGGGGGG...',
  '..GGYGGGGGYGG..',
  '..GGRGGGGGRGG..',
  '..GGGYYYYYGGG..',
  '.GGGGGYGYGGGGG.',
  '.G.GGGGGGGGG.G.',
  '.G.G.GGYGG.G.G.',
  '..GG.GGGGG.GG..',
  '..G..G.G.G..G..',
  '.....G.G.G.....',
  '....GG...GG....',
  '....G.....G....',
  '...............',
];

export const BOSS_HEALTHY_PALETTE: Palette = {
  G: '#22df62',
  Y: '#ffe147',
  R: '#ff2e4c',
};

export const BOSS_DAMAGED_PALETTE: Palette = {
  G: '#4389ff',
  Y: '#e040fb',
  R: '#5ef2ff',
};

export const BOSS_FLASH_PALETTE: Palette = {
  G: '#ffffff',
  Y: '#e0f2fe',
  R: '#ffffff',
};

/** Butterfly / Goei Frame 0 (Wings Up, 13x12) */
export const BUTTERFLY_FRAME_0: PixelSprite = [
  '...R.....R...',
  '.RRR..B..RRR.',
  'RYRRR.W.RRRYR',
  'RRRRRWWWRRRRR',
  'RRRRWWWWWRRRR',
  '.RRRWWWWWRRR.',
  '..RR.WWW.RR..',
  '.RRR.WWW.RRR.',
  '.RR...W...RR.',
  '..R...W...R..',
  '......W......',
  '.............',
];

/** Butterfly / Goei Frame 1 (Wings Down, 13x12) */
export const BUTTERFLY_FRAME_1: PixelSprite = [
  '.....R.R.....',
  '....R.B.R....',
  '..RRR.W.RRR..',
  '.RYRRWWWRRYR.',
  '.RRRWWWWWRRR.',
  'RRRRWWWWWRRRR',
  'RRRR.WWW.RRRR',
  '.RRR.WWW.RRR.',
  '..RR..W..RR..',
  '...R..W..R...',
  '......W......',
  '.............',
];

export const BUTTERFLY_PALETTE: Palette = {
  R: '#ff2b4a',
  W: '#f8fbff',
  Y: '#ffe147',
  B: '#38bdf8',
};

/** Bee / Zako Frame 0 (Wings Out, 13x12) */
export const BEE_FRAME_0: PixelSprite = [
  '....B...B....',
  '.....BBB.....',
  '.YY.BRBRB.YY.',
  'YYYYBBBBBYUYY'.replace('U', 'Y'),
  'YYYYBYYYBYYYY',
  '.YYYBBBBBYYY.',
  '..YYBYYYBYY..',
  '....BBBBB....',
  '...Y.BBB.Y...',
  '.....BBB.....',
  '......B......',
  '.............',
];

/** Bee / Zako Frame 1 (Wings Back, 13x12) */
export const BEE_FRAME_1: PixelSprite = [
  '....B...B....',
  '.....BBB.....',
  '....BRBRB....',
  '..YYBBBBBYY..',
  '.YYYBYYYBYYY.',
  '.YYYBBBBBYYY.',
  '..YYBYYYBYY..',
  '..Y.BBBBB.Y..',
  '..Y..BBB..Y..',
  '.....BBB.....',
  '......B......',
  '.............',
];

export const BEE_PALETTE: Palette = {
  Y: '#ffd93d',
  B: '#3b82f6',
  R: '#ff2e4c',
};

/** Challenging Stage Scorpion / Galaxian Flagship (13x13) */
export const SCORPION_FRAME_0: PixelSprite = [
  '......Y......',
  '.....YYY.....',
  '.Y...YRY...Y.',
  'YY..YYRYY..YY',
  'YYY.YRCYR.YYY',
  'YYYYYRRRYYYYY',
  '.YYYYRRRYYYY.',
  '..YY.YRY.YY..',
  '....YY.YY....',
  '...YY...YY...',
  '...Y.....Y...',
  '.............',
  '.............',
];

export const SCORPION_PALETTE: Palette = {
  Y: '#ffe147',
  R: '#ff2e4c',
  C: '#38e8ff',
};

/** Challenging Stage Dragonfly (13x12) */
export const DRAGONFLY_FRAME_0: PixelSprite = [
  '.....R.R.....',
  '....RYRYR....',
  '.CCCCRRRCCCC.',
  'CCCCCYRYCCCCC',
  '..CC.RRR.CC..',
  '.CCC.RRR.CCC.',
  '..CC..R..CC..',
  '......R......',
  '.....RRR.....',
  '......R......',
  '.............',
  '.............',
];

export const DRAGONFLY_PALETTE: Palette = {
  C: '#22d3ee',
  R: '#ff385c',
  Y: '#ffe147',
};

/** Classic 1981 Galaga 4-Frame Enemy Pixel-Shatter Explosion */
export const ENEMY_EXPLOSION_FRAMES: PixelSprite[] = [
  // Frame 0: Hot compact core spark
  [
    '.....Y.....',
    '...Y.W.Y...',
    '....WWW....',
    '.Y.WWRWW.Y.',
    '..WWWRWWW..',
    'Y.WRRRRRW.Y',
    '..WWWRWWW..',
    '.Y.WWRWW.Y.',
    '....WWW....',
    '...Y.W.Y...',
    '.....Y.....',
  ],
  // Frame 1: Bursting jagged pixel ring
  [
    '....Y...Y....',
    '..R..Y.Y..R..',
    '.R.Y.WWW.Y.R.',
    '..Y.WRRRW.Y..',
    'Y..WR.Y.RW..Y',
    '.YW.R...R.WY.',
    '..W.Y...Y.W..',
    '.YW.R...R.WY.',
    'Y..WR.Y.RW..Y',
    '..Y.WRRRW.Y..',
    '.R.Y.WWW.Y.R.',
    '..R..Y.Y..R..',
    '....Y...Y....',
  ],
  // Frame 2: Wide shattering pixel clusters
  [
    '....R.....R....',
    '..Y...C.C...Y..',
    '.R..Y.....Y..R.',
    '....R..W..R....',
    'Y.R.........R.Y',
    '..C..Y...Y..C..',
    '.R...........R.',
    '...W.......W...',
    '.R...........R.',
    '..C..Y...Y..C..',
    'Y.R.........R.Y',
    '....R..W..R....',
    '.R..Y.....Y..R.',
    '..Y...C.C...Y..',
    '....R.....R....',
  ],
  // Frame 3: Scattered pixel dust dots
  [
    '...Y.......Y...',
    '.R...........R.',
    '.....C...C.....',
    'Y.............Y',
    '...R.......R...',
    '...............',
    '.C...........C.',
    '...............',
    '.C...........C.',
    '...............',
    '...R.......R...',
    'Y.............Y',
    '.....C...C.....',
    '.R...........R.',
    '...Y.......Y...',
  ],
];

/** Classic Iconic 4-Frame Player Fighter Pixel-Shatter Explosion (19x19) */
export const PLAYER_EXPLOSION_FRAMES: PixelSprite[] = [
  // Frame 0: White-hot fighter shatter core
  [
    '.........W.........',
    '.......R.W.R.......',
    '.....Y.WWWWW.Y.....',
    '....R.WWRRRWW.R....',
    '...Y.WRRWWWRRW.Y...',
    '..R.WRWWBBBWWWR.R..',
    '..WWWRWBBBBBWRWWW..',
    '.R.WRWBBWWWBBWRW.R.',
    'WWWWWRBWWWWWBRWWWWW',
    '.R.WRWBBWWWBBWRW.R.',
    '..WWWRWBBBBBWRWWW..',
    '..R.WRWWBBBWWWR.R..',
    '...Y.WRRWWWRRW.Y...',
    '....R.WWRRRWW.R....',
    '.....Y.WWWWW.Y.....',
    '.......R.W.R.......',
    '.........W.........',
  ],
  // Frame 1: Massive ragged red/white/blue pixel blast
  [
    '......R.....R......',
    '....Y..W...W..Y....',
    '..R..WW.R.R.WW..R..',
    '.Y.RR..WWWWW..RR.Y.',
    '..R..WW.B.B.WW..R..',
    'R..WW..R...R..WW..R',
    '.WW..B.......B..WW.',
    '..R.W....Y....W.R..',
    '.R.W...Y.W.Y...W.R.',
    '..R.W....Y....W.R..',
    '.WW..B.......B..WW.',
    'R..WW..R...R..WW..R',
    '..R..WW.B.B.WW..R..',
    '.Y.RR..WWWWW..RR.Y.',
    '..R..WW.R.R.WW..R..',
    '....Y..W...W..Y....',
    '......R.....R......',
  ],
  // Frame 2: Wide scattered pixel chunks
  [
    '....R.........R....',
    '..W...Y.....Y...W..',
    '.R..B....R....B..R.',
    '......W.....W......',
    'Y..R...........R..Y',
    '..W....B...B....W..',
    '....R.........R....',
    '.R.......W.......R.',
    '...Y...W...W...Y...',
    '.R.......W.......R.',
    '....R.........R....',
    '..W....B...B....W..',
    'Y..R...........R..Y',
    '......W.....W......',
    '.R..B....R....B..R.',
    '..W...Y.....Y...W..',
    '....R.........R....',
  ],
  // Frame 3: Fine disintegrating pixel specks
  [
    '..R.............R..',
    '......Y.....Y......',
    'W.................W',
    '....B.........B....',
    '.R...............R.',
    '........W.W........',
    '...Y...........Y...',
    '...................'.replace(/ /g, '.'),
    'R.................R',
    '...................',
    '...Y...........Y...',
    '........W.W........',
    '.R...............R.',
    '....B.........B....',
    'W.................W',
    '......Y.....Y......',
    '..R.............R..',
  ],
];

export const EXPLOSION_PALETTE: Palette = {
  W: '#ffffff',
  Y: '#ffe147',
  R: '#ff3550',
  C: '#38e8ff',
  B: '#38bdf8',
};

/** Helper to draw a crisp pixel-art sprite centered at (0,0) */
export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  palette: Palette,
  pixelSize: number,
): void {
  const rows = sprite.length;
  const cols = sprite[0]?.length ?? 0;
  const ox = (-cols * pixelSize) / 2;
  const oy = (-rows * pixelSize) / 2;

  for (let r = 0; r < rows; r++) {
    const row = sprite[r];
    for (let c = 0; c < cols; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      // Slight +0.08 overlap eliminates subpixel hairline seams on fractional DPR transforms
      ctx.fillRect(ox + c * pixelSize, oy + r * pixelSize, pixelSize + 0.08, pixelSize + 0.08);
    }
  }
}
