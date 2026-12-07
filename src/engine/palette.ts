import type {
  CraftPresetId,
  PaletteColor,
  ProgressStatus,
} from '../types/project';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface LabColor {
  l: number;
  a: number;
  b: number;
}

export interface PaletteStat {
  color: PaletteColor;
  count: number;
  percentage: number;
  completedCount: number;
  inProgressCount: number;
}

const SYMBOLS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890abcdefghijklmnopqrstuvwxyz!@#$%&*+=?';

interface NamedSwatch {
  name: string;
  hex: string;
  brandCode?: string;
}

const NAMED_COLORS: NamedSwatch[] = [
  { name: 'Pure Black', hex: '#000000' },
  { name: 'Charcoal', hex: '#1F2937' },
  { name: 'Slate Ink', hex: '#0F172A' },
  { name: 'Dark Gray', hex: '#4B5563' },
  { name: 'Medium Gray', hex: '#6B7280' },
  { name: 'Cool Silver', hex: '#9CA3AF' },
  { name: 'Light Gray', hex: '#D1D5DB' },
  { name: 'Off White', hex: '#F3F4F6' },
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Warm Cream', hex: '#FEF3C7' },
  { name: 'Ivory', hex: '#FFFBEB' },
  { name: 'Maroon', hex: '#7F1D1D' },
  { name: 'Crimson', hex: '#B91C1C' },
  { name: 'Bright Red', hex: '#EF4444' },
  { name: 'Coral Red', hex: '#F87171' },
  { name: 'Rose Pink', hex: '#F43F5E' },
  { name: 'Blush Pink', hex: '#FBCFE8' },
  { name: 'Hot Magenta', hex: '#EC4899' },
  { name: 'Deep Plum', hex: '#581C87' },
  { name: 'Royal Purple', hex: '#7C3AED' },
  { name: 'Lavender', hex: '#C4B5FD' },
  { name: 'Midnight Navy', hex: '#1E3A8A' },
  { name: 'Dark Blue', hex: '#345678' },
  { name: 'Cobalt Blue', hex: '#2563EB' },
  { name: 'Studio Indigo', hex: '#4F46E5' },
  { name: 'Steel Blue', hex: '#4682B4' },
  { name: 'Sky Blue', hex: '#38BDF8' },
  { name: 'Powder Blue', hex: '#BAE6FD' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Dark Teal', hex: '#115E59' },
  { name: 'Cyan', hex: '#06B6D4' },
  { name: 'Mint Green', hex: '#6EE7B7' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Forest Green', hex: '#166534' },
  { name: 'Leaf Green', hex: '#22C55E' },
  { name: 'Lime Green', hex: '#84CC16' },
  { name: 'Olive Green', hex: '#65A30D' },
  { name: 'Deep Olive', hex: '#3F6212' },
  { name: 'Mustard', hex: '#CA8A04' },
  { name: 'Amber Gold', hex: '#F59E0B' },
  { name: 'Bright Yellow', hex: '#FACC15' },
  { name: 'Butter Yellow', hex: '#FEF08A' },
  { name: 'Bright Orange', hex: '#F97316' },
  { name: 'Burnt Orange', hex: '#C2410C' },
  { name: 'Peach', hex: '#FDBA74' },
  { name: 'Terracotta', hex: '#9A3412' },
  { name: 'Chestnut Brown', hex: '#78350F' },
  { name: 'Chocolate Brown', hex: '#451A03' },
  { name: 'Warm Taupe', hex: '#A8A29E' },
  { name: 'Sandstone', hex: '#D6D3D1' },
];

export const DMC_PRESET: NamedSwatch[] = [
  { brandCode: 'DMC 310', name: 'Black', hex: '#000000' },
  { brandCode: 'DMC BLANC', name: 'White', hex: '#FFFFFF' },
  { brandCode: 'DMC ECRU', name: 'Ecru', hex: '#F0EADC' },
  { brandCode: 'DMC 321', name: 'Christmas Red', hex: '#C81D31' },
  { brandCode: 'DMC 666', name: 'Bright Red', hex: '#E31D42' },
  { brandCode: 'DMC 817', name: 'Coral Red Very Dark', hex: '#BB1E2B' },
  { brandCode: 'DMC 3705', name: 'Melon Dark', hex: '#FF5B6B' },
  { brandCode: 'DMC 602', name: 'Cranberry Medium', hex: '#DF487E' },
  { brandCode: 'DMC 818', name: 'Baby Pink', hex: '#FFDCE4' },
  { brandCode: 'DMC 740', name: 'Tangerine', hex: '#FF8200' },
  { brandCode: 'DMC 742', name: 'Tangerine Light', hex: '#FFAE3B' },
  { brandCode: 'DMC 973', name: 'Canary Bright', hex: '#FFE300' },
  { brandCode: 'DMC 445', name: 'Lemon Light', hex: '#FFF788' },
  { brandCode: 'DMC 700', name: 'Christmas Green Bright', hex: '#067335' },
  { brandCode: 'DMC 702', name: 'Kelly Green', hex: '#289D48' },
  { brandCode: 'DMC 704', name: 'Chartreuse Bright', hex: '#99CF3B' },
  { brandCode: 'DMC 959', name: 'Seagreen Medium', hex: '#5BC2A8' },
  { brandCode: 'DMC 3846', name: 'Turquoise Bright Light', hex: '#00C4E0' },
  { brandCode: 'DMC 796', name: 'Royal Blue Dark', hex: '#14337E' },
  { brandCode: 'DMC 798', name: 'Delft Blue Dark', hex: '#395A9C' },
  { brandCode: 'DMC 799', name: 'Delft Blue Medium', hex: '#6389C6' },
  { brandCode: 'DMC 825', name: 'Blue Dark', hex: '#345678' },
  { brandCode: 'DMC 3325', name: 'Baby Blue Light', hex: '#B5D2EA' },
  { brandCode: 'DMC 550', name: 'Violet Very Dark', hex: '#4B185A' },
  { brandCode: 'DMC 552', name: 'Violet Medium', hex: '#7A3B89' },
  { brandCode: 'DMC 210', name: 'Lavender Medium', hex: '#C29BD0' },
  { brandCode: 'DMC 300', name: 'Mahogany Very Dark', hex: '#6B3314' },
  { brandCode: 'DMC 434', name: 'Brown Light', hex: '#9A5B32' },
  { brandCode: 'DMC 436', name: 'Tan', hex: '#CB8C5B' },
  { brandCode: 'DMC 738', name: 'Tan Very Light', hex: '#EAC79C' },
  { brandCode: 'DMC 317', name: 'Pewter Gray', hex: '#666A71' },
  { brandCode: 'DMC 415', name: 'Pearl Gray', hex: '#C7CBD1' },
];

export const PERLER_PRESET: NamedSwatch[] = [
  { brandCode: 'P01', name: 'White', hex: '#FFFFFF' },
  { brandCode: 'P18', name: 'Black', hex: '#18181B' },
  { brandCode: 'P17', name: 'Grey', hex: '#8E939D' },
  { brandCode: 'P92', name: 'Dark Grey', hex: '#4E535B' },
  { brandCode: 'P05', name: 'Red', hex: '#DC2626' },
  { brandCode: 'P38', name: 'Magenta', hex: '#DB2777' },
  { brandCode: 'P06', name: 'Pink', hex: '#F9A8D4' },
  { brandCode: 'P04', name: 'Orange', hex: '#F97316' },
  { brandCode: 'P03', name: 'Yellow', hex: '#FACC15' },
  { brandCode: 'P02', name: 'Cream', hex: '#FDE68A' },
  { brandCode: 'P10', name: 'Dark Green', hex: '#15803D' },
  { brandCode: 'P61', name: 'Kiwi Lime', hex: '#84CC16' },
  { brandCode: 'P53', name: 'Pastel Green', hex: '#86EFAC' },
  { brandCode: 'P08', name: 'Dark Blue', hex: '#1D4ED8' },
  { brandCode: 'P09', name: 'Light Blue', hex: '#38BDF8' },
  { brandCode: 'P62', name: 'Turquoise', hex: '#06B6D4' },
  { brandCode: 'P07', name: 'Purple', hex: '#7E22CE' },
  { brandCode: 'P54', name: 'Pastel Lavender', hex: '#C4B5FD' },
  { brandCode: 'P12', name: 'Brown', hex: '#78350F' },
  { brandCode: 'P35', name: 'Tan', hex: '#D6A87C' },
  { brandCode: 'P33', name: 'Peach', hex: '#FDBA74' },
];

export const PICO8_PRESET: NamedSwatch[] = [
  { brandCode: 'P8-0', name: 'Black', hex: '#000000' },
  { brandCode: 'P8-1', name: 'Dark Blue', hex: '#1D2B53' },
  { brandCode: 'P8-2', name: 'Dark Purple', hex: '#7E2553' },
  { brandCode: 'P8-3', name: 'Dark Green', hex: '#008751' },
  { brandCode: 'P8-4', name: 'Brown', hex: '#AB5236' },
  { brandCode: 'P8-5', name: 'Dark Gray', hex: '#5F574F' },
  { brandCode: 'P8-6', name: 'Light Gray', hex: '#C2C3C7' },
  { brandCode: 'P8-7', name: 'White', hex: '#FFF1E8' },
  { brandCode: 'P8-8', name: 'Red', hex: '#FF004D' },
  { brandCode: 'P8-9', name: 'Orange', hex: '#FFA300' },
  { brandCode: 'P8-10', name: 'Yellow', hex: '#FFEC27' },
  { brandCode: 'P8-11', name: 'Green', hex: '#00E436' },
  { brandCode: 'P8-12', name: 'Blue', hex: '#29ADFF' },
  { brandCode: 'P8-13', name: 'Indigo', hex: '#83769C' },
  { brandCode: 'P8-14', name: 'Pink', hex: '#FF77A8' },
  { brandCode: 'P8-15', name: 'Peach', hex: '#FFCCAA' },
];

export function getPresetSwatches(presetId: CraftPresetId): NamedSwatch[] {
  if (presetId === 'dmc') return DMC_PRESET;
  if (presetId === 'perler') return PERLER_PRESET;
  if (presetId === 'pico8') return PICO8_PRESET;
  return NAMED_COLORS;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 0, g: 0, b: 0 };
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToLab({ r, g, b }: RgbColor): LabColor {
  const linearize = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const rl = linearize(r);
  const gl = linearize(g);
  const bl = linearize(b);

  const x = (rl * 0.4124 + gl * 0.3576 + bl * 0.1805) / 0.95047;
  const y = (rl * 0.2126 + gl * 0.7152 + bl * 0.0722) / 1.0;
  const z = (rl * 0.0193 + gl * 0.1192 + bl * 0.9505) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function deltaE(lab1: LabColor, lab2: LabColor): number {
  const dl = lab1.l - lab2.l;
  const da = lab1.a - lab2.a;
  const db = lab1.b - lab2.b;
  return Math.sqrt(dl * dl + da * da + db * db);
}

export function hexDeltaE(hexA: string, hexB: string): number {
  return deltaE(rgbToLab(hexToRgb(hexA)), rgbToLab(hexToRgb(hexB)));
}

export function findNearestSwatch(
  hex: string,
  swatches: NamedSwatch[],
): NamedSwatch {
  const targetLab = rgbToLab(hexToRgb(hex));
  let best = swatches[0] ?? { name: 'Custom Color', hex };
  let bestDist = Infinity;

  for (const sw of swatches) {
    if (sw.hex.toUpperCase() === hex.toUpperCase()) return sw;
    const dist = deltaE(targetLab, rgbToLab(hexToRgb(sw.hex)));
    if (dist < bestDist) {
      bestDist = dist;
      best = sw;
    }
  }
  return best;
}

export function nameHexColor(hex: string): string {
  const upper = hex.toUpperCase();
  const exact = NAMED_COLORS.find((c) => c.hex === upper);
  if (exact) return exact.name;
  return findNearestSwatch(upper, NAMED_COLORS).name;
}

export function getContrastTextColor(hex: string): '#0F172A' | '#FFFFFF' {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#0F172A' : '#FFFFFF';
}

export function getSymbolForIndex(index: number): string {
  if (index < SYMBOLS.length) {
    return SYMBOLS[index] ?? '•';
  }
  return `S${index + 1}`;
}

export function snapHexToPreset(
  hex: string,
  presetId: CraftPresetId,
): { hex: string; name: string; brandCode?: string } {
  if (presetId === 'extracted') {
    const upper = hex.toUpperCase();
    return { hex: upper, name: nameHexColor(upper) };
  }
  const match = findNearestSwatch(hex, getPresetSwatches(presetId));
  return {
    hex: match.hex.toUpperCase(),
    name: match.name,
    brandCode: match.brandCode,
  };
}

export function syncPaletteWithCells(
  cells: (string | null)[],
  existingPalette: PaletteColor[],
): PaletteColor[] {
  const existingByHex = new Map<string, PaletteColor>();
  for (const item of existingPalette) {
    existingByHex.set(item.hex.toUpperCase(), item);
  }

  const seenHexes = new Set<string>();
  const result: PaletteColor[] = [];

  for (const item of existingPalette) {
    const hex = item.hex.toUpperCase();
    if (!seenHexes.has(hex)) {
      seenHexes.add(hex);
      result.push({ ...item, hex });
    }
  }

  for (const cell of cells) {
    if (!cell) continue;
    const hex = cell.toUpperCase();
    if (!seenHexes.has(hex)) {
      seenHexes.add(hex);
      const existing = existingByHex.get(hex);
      result.push(
        existing ?? {
          id: `col_${hex.slice(1)}`,
          hex,
          name: nameHexColor(hex),
          symbol: getSymbolForIndex(result.length),
        },
      );
    }
  }

  return result;
}

export function computePaletteStats(
  cells: (string | null)[],
  palette: PaletteColor[],
  progress?: ProgressStatus[],
): PaletteStat[] {
  const totalPainted = cells.reduce((acc, c) => (c ? acc + 1 : acc), 0);
  const counts = new Map<string, { count: number; completed: number; inProgress: number }>();

  for (let i = 0; i < cells.length; i++) {
    const hex = cells[i];
    if (!hex) continue;
    const upper = hex.toUpperCase();
    const cur = counts.get(upper) ?? { count: 0, completed: 0, inProgress: 0 };
    cur.count += 1;
    const status = progress?.[i] ?? 0;
    if (status === 2) cur.completed += 1;
    else if (status === 1) cur.inProgress += 1;
    counts.set(upper, cur);
  }

  const synced = syncPaletteWithCells(cells, palette);
  return synced.map((color) => {
    const entry = counts.get(color.hex.toUpperCase()) ?? {
      count: 0,
      completed: 0,
      inProgress: 0,
    };
    return {
      color,
      count: entry.count,
      percentage: totalPainted > 0 ? Number(((entry.count / totalPainted) * 100).toFixed(1)) : 0,
      completedCount: entry.completed,
      inProgressCount: entry.inProgress,
    };
  });
}

export function replaceColorInGrid(
  cells: (string | null)[],
  fromHex: string,
  toHex: string | null,
): (string | null)[] {
  const target = fromHex.toUpperCase();
  const nextVal = toHex ? toHex.toUpperCase() : null;
  return cells.map((c) => (c && c.toUpperCase() === target ? nextVal : c));
}

export function mergeSimilarPaletteColors(
  cells: (string | null)[],
  palette: PaletteColor[],
  thresholdDeltaE: number,
): { cells: (string | null)[]; palette: PaletteColor[]; mergedCount: number } {
  const stats = computePaletteStats(cells, palette)
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  if (stats.length <= 1) {
    return { cells: [...cells], palette: [...palette], mergedCount: 0 };
  }

  const representatives: PaletteColor[] = [];
  const remap = new Map<string, string>();
  let mergedCount = 0;

  for (const stat of stats) {
    const hex = stat.color.hex.toUpperCase();
    const lab = rgbToLab(hexToRgb(hex));
    let matchedRep: PaletteColor | null = null;

    for (const rep of representatives) {
      if (deltaE(lab, rgbToLab(hexToRgb(rep.hex))) <= thresholdDeltaE) {
        matchedRep = rep;
        break;
      }
    }

    if (matchedRep) {
      remap.set(hex, matchedRep.hex.toUpperCase());
      mergedCount += 1;
    } else {
      representatives.push(stat.color);
      remap.set(hex, hex);
    }
  }

  const nextCells = cells.map((c) => (c ? remap.get(c.toUpperCase()) ?? c : null));
  const nextPalette = syncPaletteWithCells(nextCells, representatives);
  return { cells: nextCells, palette: nextPalette, mergedCount };
}

export function reducePaletteToMaxColors(
  cells: (string | null)[],
  palette: PaletteColor[],
  targetColors: number,
): { cells: (string | null)[]; palette: PaletteColor[]; mergedCount: number } {
  const target = Math.max(1, Math.round(targetColors));
  const usedStats = computePaletteStats(cells, palette)
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  if (usedStats.length <= target) {
    return {
      cells: [...cells],
      palette: removeUnusedFromPalette(cells, palette),
      mergedCount: 0,
    };
  }

  // Keep the most representative colors spaced in Lab, then merge remaining colors to nearest
  const active = usedStats.map((s) => ({
    color: s.color,
    count: s.count,
    lab: rgbToLab(hexToRgb(s.color.hex)),
  }));

  const remap = new Map<string, string>();
  for (const item of active) {
    remap.set(item.color.hex.toUpperCase(), item.color.hex.toUpperCase());
  }

  while (active.length > target) {
    // Merge the least frequent color into its closest Lab neighbor
    active.sort((a, b) => a.count - b.count);
    const victim = active.shift();
    if (!victim) break;

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < active.length; i++) {
      const candidate = active[i];
      if (!candidate) continue;
      const dist = deltaE(victim.lab, candidate.lab);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    const keeper = active[bestIdx];
    if (keeper) {
      keeper.count += victim.count;
      const victimHex = victim.color.hex.toUpperCase();
      const keeperHex = keeper.color.hex.toUpperCase();
      for (const [k, v] of remap.entries()) {
        if (v === victimHex) remap.set(k, keeperHex);
      }
    }
  }

  const nextCells = cells.map((c) => (c ? remap.get(c.toUpperCase()) ?? c : null));
  const keptPalette = active.map((a) => a.color);
  return {
    cells: nextCells,
    palette: syncPaletteWithCells(nextCells, keptPalette),
    mergedCount: usedStats.length - active.length,
  };
}

export function removeUnusedFromPalette(
  cells: (string | null)[],
  palette: PaletteColor[],
): PaletteColor[] {
  const used = new Set<string>();
  for (const c of cells) {
    if (c) used.add(c.toUpperCase());
  }
  return palette.filter((p) => used.has(p.hex.toUpperCase()));
}

export function sortPaletteList(
  palette: PaletteColor[],
  cells: (string | null)[],
  mode: 'frequency' | 'hue' | 'name',
): PaletteColor[] {
  const stats = computePaletteStats(cells, palette);
  if (mode === 'frequency') {
    return stats.sort((a, b) => b.count - a.count).map((s) => s.color);
  }
  if (mode === 'name') {
    return [...palette].sort((a, b) => a.name.localeCompare(b.name));
  }
  return [...palette].sort((a, b) => {
    const ha = rgbToHue(hexToRgb(a.hex));
    const hb = rgbToHue(hexToRgb(b.hex));
    return ha - hb;
  });
}

function rgbToHue({ r, g, b }: RgbColor): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return (h * 60 + 360) % 360;
}
