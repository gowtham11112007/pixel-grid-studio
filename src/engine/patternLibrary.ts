import type { PaletteColor, Project } from '../types/project';
import { createBlankProject } from '../storage/projectRepo';
import { getSymbolForIndex, nameHexColor } from './palette';

export interface PatternTemplate {
  id: string;
  title: string;
  category: 'Pixel Art' | 'Cross-Stitch' | 'Bead Art' | 'Geometric';
  cols: number;
  rows: number;
  difficulty: 'Starter' | 'Intermediate' | 'Detailed';
  description: string;
  cells: (string | null)[];
  palette: PaletteColor[];
}

export interface BlankSheetTemplate {
  id: string;
  label: string;
  cols: number;
  rows: number;
  description: string;
}

export const BLANK_SHEET_TEMPLATES: BlankSheetTemplate[] = [
  { id: '21x30', label: '21 × 30', cols: 21, rows: 30, description: 'Portrait A4 craft sheet' },
  { id: '30x30', label: '30 × 30', cols: 30, rows: 30, description: 'Standard square pegboard' },
  { id: '40x40', label: '40 × 40', cols: 40, rows: 40, description: 'Medium pixel & bead canvas' },
  { id: '50x50', label: '50 × 50', cols: 50, rows: 50, description: 'Detailed cross-stitch hoop' },
];

function buildFromAscii(
  rowsStr: string[],
  legend: Record<string, string | null>,
): { cols: number; rows: number; cells: (string | null)[]; palette: PaletteColor[] } {
  const rows = rowsStr.length;
  const cols = rowsStr[0]?.length ?? 1;
  const cells: (string | null)[] = new Array(cols * rows).fill(null);
  const paletteMap = new Map<string, PaletteColor>();

  for (let r = 0; r < rows; r++) {
    const line = rowsStr[r] ?? '';
    for (let c = 0; c < cols; c++) {
      const ch = line[c] ?? '.';
      const hex = legend[ch] ?? null;
      if (!hex) continue;
      const upper = hex.toUpperCase();
      cells[r * cols + c] = upper;
      if (!paletteMap.has(upper)) {
        paletteMap.set(upper, {
          id: `tpl_${paletteMap.size + 1}`,
          hex: upper,
          name: nameHexColor(upper),
          symbol: getSymbolForIndex(paletteMap.size),
        });
      }
    }
  }

  return {
    cols,
    rows,
    cells,
    palette: Array.from(paletteMap.values()),
  };
}

function buildMandalaPattern(size = 25): {
  cols: number;
  rows: number;
  cells: (string | null)[];
  palette: PaletteColor[];
} {
  const cells: (string | null)[] = new Array(size * size).fill(null);
  const center = Math.floor(size / 2);
  const c1 = '#1E3A8A'; // Midnight Navy
  const c2 = '#4F46E5'; // Studio Indigo
  const c3 = '#38BDF8'; // Sky Blue
  const c4 = '#F59E0B'; // Amber Gold

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const dx = Math.abs(c - center);
      const dy = Math.abs(r - center);
      const dist = dx + dy;
      const maxD = Math.max(dx, dy);

      let hex: string | null = null;
      if (maxD <= 1) hex = c4;
      else if (dist === 3 || dist === 4) hex = c2;
      else if (maxD === 5 && (dx === 0 || dy === 0 || dx === dy)) hex = c4;
      else if (dist === 7 || dist === 8) hex = c3;
      else if (maxD === 9 || (dist === 11 && maxD <= 10)) hex = c1;
      else if (maxD === 11 && (dx <= 2 || dy <= 2 || dx === dy)) hex = c2;
      else if (maxD === 12 && (dx === 0 || dy === 0)) hex = c4;

      cells[r * size + c] = hex;
    }
  }

  const palette: PaletteColor[] = [
    { id: 'm1', hex: c1, name: 'Midnight Navy', symbol: 'A' },
    { id: 'm2', hex: c2, name: 'Studio Indigo', symbol: 'B' },
    { id: 'm3', hex: c3, name: 'Sky Blue', symbol: 'C' },
    { id: 'm4', hex: c4, name: 'Amber Gold', symbol: 'D' },
  ];

  return { cols: size, rows: size, cells, palette };
}

function buildSunsetBadge(size = 24): {
  cols: number;
  rows: number;
  cells: (string | null)[];
  palette: PaletteColor[];
} {
  const cells: (string | null)[] = new Array(size * size).fill(null);
  const colors = {
    skyTop: '#1E3A8A',
    skyMid: '#4F46E5',
    skyLow: '#F43F5E',
    sun: '#FACC15',
    mtnDark: '#0F172A',
    mtnMid: '#345678',
    water: '#38BDF8',
  };

  const cx = size / 2 - 0.5;
  const cy = size / 2 - 0.5;
  const radius = size * 0.45;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const dist = Math.hypot(c - cx, r - cy);
      if (dist > radius) continue;

      let hex: string;
      if (r >= 15) {
        hex = (r + c) % 4 === 0 ? colors.skyLow : colors.water;
      } else {
        const peak1 = 15 - Math.max(0, 7 - Math.abs(c - 8));
        const peak2 = 15 - Math.max(0, 6 - Math.abs(c - 16));
        if (r >= peak1) hex = colors.mtnDark;
        else if (r >= peak2) hex = colors.mtnMid;
        else if (Math.hypot(c - 12, r - 9) <= 3.1) hex = colors.sun;
        else if (r < 6) hex = colors.skyTop;
        else if (r < 10) hex = colors.skyMid;
        else hex = colors.skyLow;
      }
      cells[r * size + c] = hex;
    }
  }

  const palette: PaletteColor[] = Object.entries(colors).map(([k, hex], idx) => ({
    id: `sb_${k}`,
    hex: hex.toUpperCase(),
    name: nameHexColor(hex),
    symbol: getSymbolForIndex(idx),
  }));

  return { cols: size, rows: size, cells, palette };
}

const HEART_ASCII = buildFromAscii(
  [
    '.....................',
    '...YYYY..............',
    '....YY.....RRRR..RRRR',
    '..........RRRRRRRRRRR',
    '.........RRRRWRRRRRRR',
    '.........RRRRRRRRRRRR',
    '..........RRRRRRRRRRR',
    '...........RRRRRRRRR.',
    '............RRRRRRR..',
    '.............RRRRR...',
    '..............RRR....',
    '...............R.....',
    '.....................',
    '....BBBB.............',
    '...BBBBBB............',
    '....BBBB.............',
    '.....................',
  ].map((row) => row.padEnd(21, '.')),
  {
    '.': null,
    R: '#EF4444',
    W: '#FBCFE8',
    Y: '#FACC15',
    B: '#38BDF8',
  },
);

const ROCKET_ASCII = buildFromAscii(
  [
    '.........KK.........',
    '........KWWK........',
    '.......KWWWWK.......',
    '......KWRRRRWK......',
    '......KWWWWWWK......',
    '.....KWWBBBBWWK.....',
    '.....KWBSSSSBWK.....',
    '.....KWBSSSSBWK.....',
    '.....KWWBBBBWWK.....',
    '.....KWWWWWWWWK.....',
    '....KKWWWWWWWWKK....',
    '...KRRWWWWWWWWRRK...',
    '..KRRRWWWWWWWWRRRK..',
    '..KRRKWWWWWWWWKRRK..',
    '..KK.KWRRRRRRWK.KK..',
    '.....KKKKKKKKKK.....',
    '......KOOYYOOK......',
    '.......KYYYYK.......',
    '........KYYK........',
    '.........KK.........',
  ],
  {
    '.': null,
    K: '#0F172A',
    W: '#FFFFFF',
    R: '#EF4444',
    B: '#2563EB',
    S: '#38BDF8',
    O: '#F97316',
    Y: '#FACC15',
  },
);

const MUG_ASCII = buildFromAscii(
  [
    '.......G....G.......',
    '........G..G........',
    '.......G....G.......',
    '....................',
    '....KKKKKKKKKKKK....',
    '...KWWWWWWWWWWWWK...',
    '...KWCCHHHHHHCCWK...',
    '...KWWWWWWWWWWWWKKK.',
    '...KBBBBBBBBBBBBK.K.',
    '...KBBBBWWWWBBBBK.K.',
    '...KBBBBWYYWBBBBK.K.',
    '...KBBBBWWWWBBBBKK..',
    '...KBBBBBBBBBBBBK...',
    '...KDDDDDDDDDDDDK...',
    '....KKKKKKKKKKKK....',
    '....................',
  ],
  {
    '.': null,
    K: '#1F2937',
    W: '#FFFFFF',
    C: '#78350F',
    H: '#451A03',
    B: '#4F46E5',
    D: '#3730A3',
    Y: '#F59E0B',
    G: '#CBD5E1',
  },
);

const LEAF_ASCII = buildFromAscii(
  [
    '....................',
    '.......GGGGGG.......',
    '.....GGLLLLLLGG.....',
    '....GLLLLDDLLLLG....',
    '...GLLLDDDDDDLLLG...',
    '..GLLDDGGGGGGDDLLG..',
    '..GLLG........GLLG..',
    '.GLLLGG......GGLLLG.',
    '.GLLLLLG....GLLLLLG.',
    '.GLLDDLLG..GLLDDLLG.',
    '.GLLDDDDG..GDDDDLLG.',
    '..GLLDDG....GDDLLG..',
    '...GLLG......GLLG...',
    '....GGG..DD..GGG....',
    '.........DD.........',
    '.........DD.........',
    '.........DD.........',
    '....................',
  ],
  {
    '.': null,
    G: '#166534',
    L: '#22C55E',
    D: '#15803D',
  },
);

const MANDALA = buildMandalaPattern(25);
const SUNSET = buildSunsetBadge(24);

export const PATTERN_LIBRARY: PatternTemplate[] = [
  {
    id: 'tpl-rocket',
    title: 'Retro Space Rocket',
    category: 'Pixel Art',
    cols: ROCKET_ASCII.cols,
    rows: ROCKET_ASCII.rows,
    difficulty: 'Starter',
    description: 'Crisp 20×20 retro pixel rocket with clean outline and thruster palette.',
    cells: ROCKET_ASCII.cells,
    palette: ROCKET_ASCII.palette,
  },
  {
    id: 'tpl-sunset',
    title: 'Alpine Sunset Badge',
    category: 'Cross-Stitch',
    cols: SUNSET.cols,
    rows: SUNSET.rows,
    difficulty: 'Intermediate',
    description: '24×24 circular mountain sunset designed for cross-stitch hoops.',
    cells: SUNSET.cells,
    palette: SUNSET.palette,
  },
  {
    id: 'tpl-mandala',
    title: 'Indigo & Gold Mandala',
    category: 'Geometric',
    cols: MANDALA.cols,
    rows: MANDALA.rows,
    difficulty: 'Intermediate',
    description: 'Symmetric 25×25 mosaic pattern ideal for bead boards and diamond art.',
    cells: MANDALA.cells,
    palette: MANDALA.palette,
  },
  {
    id: 'tpl-heart',
    title: 'Sparkling Bead Heart',
    category: 'Bead Art',
    cols: HEART_ASCII.cols,
    rows: HEART_ASCII.rows,
    difficulty: 'Starter',
    description: 'Clean 21×17 pegboard starter motif with bold primary colors.',
    cells: HEART_ASCII.cells,
    palette: HEART_ASCII.palette,
  },
  {
    id: 'tpl-mug',
    title: 'Cozy Studio Mug',
    category: 'Bead Art',
    cols: MUG_ASCII.cols,
    rows: MUG_ASCII.rows,
    difficulty: 'Starter',
    description: '20×16 steaming espresso mug for quick afternoon crafting.',
    cells: MUG_ASCII.cells,
    palette: MUG_ASCII.palette,
  },
  {
    id: 'tpl-leaf',
    title: 'Botanical Leaf Stitch',
    category: 'Cross-Stitch',
    cols: LEAF_ASCII.cols,
    rows: LEAF_ASCII.rows,
    difficulty: 'Starter',
    description: 'Split botanical leaf with three harmonic forest green tones.',
    cells: LEAF_ASCII.cells,
    palette: LEAF_ASCII.palette,
  },
];

export function renderPatternThumbnail(
  cells: (string | null)[],
  cols: number,
  rows: number,
  sizePx = 160,
): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sizePx, sizePx);

  const pad = 8;
  const avail = sizePx - pad * 2;
  const cellPx = Math.min(avail / cols, avail / rows);
  const startX = (sizePx - cols * cellPx) / 2;
  const startY = (sizePx - rows * cellPx) / 2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hex = cells[r * cols + c];
      if (!hex) continue;
      ctx.fillStyle = hex;
      ctx.fillRect(
        startX + c * cellPx,
        startY + r * cellPx,
        Math.ceil(cellPx),
        Math.ceil(cellPx),
      );
    }
  }

  return canvas.toDataURL('image/png');
}

export function createProjectFromTemplate(tpl: PatternTemplate): Project {
  const base = createBlankProject({
    name: tpl.title,
    cols: tpl.cols,
    rows: tpl.rows,
    palette: tpl.palette.map((p) => ({ ...p })),
  });
  return {
    ...base,
    cells: [...tpl.cells],
    thumbnailDataUrl: renderPatternThumbnail(tpl.cells, tpl.cols, tpl.rows),
  };
}
