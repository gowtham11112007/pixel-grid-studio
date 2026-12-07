import { jsPDF } from 'jspdf';
import type {
  ExportOptions,
  PaletteColor,
  Project,
} from '../types/project';
import { PROGRESS_LABELS } from '../types/project';
import { computePhysicalSpan, formatUnitLabel } from './coordinates';
import { computeProgressSummary } from './gridTransforms';
import {
  computePaletteStats,
  getContrastTextColor,
  hexToRgb,
} from './palette';

export function generateProjectCsv(project: Project): string {
  const paletteByHex = new Map<string, PaletteColor>();
  for (const p of project.palette) {
    paletteByHex.set(p.hex.toUpperCase(), p);
  }

  const lines: string[] = [
    'row,col,coordinate,color_name,hex,rgb,symbol,brand_code,progress_status',
  ];

  for (let r = 1; r <= project.rows; r++) {
    for (let c = 1; c <= project.cols; c++) {
      const idx = (r - 1) * project.cols + (c - 1);
      const hex = project.cells[idx] ?? null;
      const pStatus = project.progress[idx] ?? 0;
      const statusLabel = PROGRESS_LABELS[pStatus];

      if (!hex) {
        lines.push(
          `${r},${c},"(${c}, ${r})",Empty,,,.,,${csvEscape(statusLabel)}`,
        );
        continue;
      }

      const upper = hex.toUpperCase();
      const meta = paletteByHex.get(upper);
      const rgb = hexToRgb(upper);
      lines.push(
        [
          r,
          c,
          csvEscape(`(${c}, ${r})`),
          csvEscape(meta?.name ?? upper),
          upper,
          csvEscape(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`),
          csvEscape(meta?.symbol ?? ''),
          csvEscape(meta?.brandCode ?? ''),
          csvEscape(statusLabel),
        ].join(','),
      );
    }
  }

  return lines.join('\n');
}

function csvEscape(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function generateProjectJson(project: Project): string {
  return JSON.stringify(project, null, 2);
}

/**
 * Renders a high-resolution PNG or JPG Canvas with optional rulers, coords, progress, and legend.
 */
export function renderExportCanvas(
  project: Project,
  options: ExportOptions,
): HTMLCanvasElement {
  const cellPx = Math.max(14, Math.round(22 * Math.max(0.75, options.scaleFactor)));
  const rulerSize = options.includeRulers ? 34 : 12;
  const gridW = project.cols * cellPx;
  const gridH = project.rows * cellPx;

  const stats = computePaletteStats(project.cells, project.palette, project.progress)
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const legendItemH = 26;
  const legendCols = Math.max(1, Math.min(3, Math.floor((gridW + rulerSize) / 240)));
  const legendRows = Math.ceil(stats.length / legendCols);
  const legendBlockH =
    options.includeLegend && stats.length > 0 ? 54 + legendRows * legendItemH : 0;

  const headerH = 56;
  const padding = 24;
  const width = Math.max(480, padding * 2 + rulerSize + gridW);
  const height = padding * 2 + headerH + rulerSize + gridH + legendBlockH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize export canvas.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Header metadata
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(project.name, padding, padding);

  const physW = computePhysicalSpan(
    project.cols,
    project.sheetConfig.cellWidth,
    project.sheetConfig.spacing,
  );
  const physH = computePhysicalSpan(
    project.rows,
    project.sheetConfig.cellHeight,
    project.sheetConfig.spacing,
  );
  const progress = computeProgressSummary(
    project.progress,
    project.cells,
    project.cols,
    project.rows,
  );

  ctx.fillStyle = '#475569';
  ctx.font = '12px Inter, sans-serif';
  const metaParts = [
    `${project.cols} × ${project.rows} cells`,
    `${formatUnitLabel(physW, project.sheetConfig.unit)} × ${formatUnitLabel(physH, project.sheetConfig.unit)}`,
    `${stats.length} colors`,
  ];
  if (options.includeProgress) {
    metaParts.push(`Progress: ${progress.completed}/${progress.totalCells} (${progress.percent}%)`);
  }
  ctx.fillText(metaParts.join('  •  '), padding, padding + 26);

  const originX = padding + rulerSize;
  const originY = padding + headerH + rulerSize;

  // Rulers
  if (options.includeRulers) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(originX, originY - rulerSize, gridW, rulerSize);
    ctx.fillRect(originX - rulerSize, originY, rulerSize, gridH);

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(originX, originY - rulerSize, gridW, rulerSize);
    ctx.strokeRect(originX - rulerSize, originY, rulerSize, gridH);

    ctx.fillStyle = '#334155';
    ctx.font = `${Math.min(11, Math.max(8, Math.floor(cellPx * 0.45)))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const colStep = cellPx < 16 ? 5 : 1;
    for (let c = 1; c <= project.cols; c++) {
      if (colStep > 1 && c !== 1 && c % colStep !== 0 && c !== project.cols) continue;
      const cx = originX + (c - 0.5) * cellPx;
      ctx.fillText(String(c), cx, originY - rulerSize / 2);
    }

    const rowStep = cellPx < 16 ? 5 : 1;
    for (let r = 1; r <= project.rows; r++) {
      if (rowStep > 1 && r !== 1 && r % rowStep !== 0 && r !== project.rows) continue;
      const ry = originY + (r - 0.5) * cellPx;
      ctx.fillText(String(r), originX - rulerSize / 2, ry);
    }
  }

  // Cells
  const paletteByHex = new Map<string, PaletteColor>();
  for (const p of project.palette) paletteByHex.set(p.hex.toUpperCase(), p);

  for (let r = 1; r <= project.rows; r++) {
    for (let c = 1; c <= project.cols; c++) {
      const idx = (r - 1) * project.cols + (c - 1);
      const hex = project.cells[idx];
      const x = originX + (c - 1) * cellPx;
      const y = originY + (r - 1) * cellPx;

      if (hex) {
        ctx.fillStyle = hex;
        ctx.fillRect(x, y, cellPx, cellPx);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x, y, cellPx, cellPx);
      }

      if (options.includeCoordinates && cellPx >= 20) {
        const textColor = hex ? getContrastTextColor(hex) : '#64748B';
        ctx.fillStyle = textColor;
        ctx.font = `${Math.max(7, Math.floor(cellPx * 0.28))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${c},${r}`, x + cellPx / 2, y + cellPx / 2);
      } else if (hex && cellPx >= 16) {
        const sym = paletteByHex.get(hex.toUpperCase())?.symbol;
        if (sym && options.includeLegend) {
          ctx.fillStyle = getContrastTextColor(hex);
          ctx.globalAlpha = 0.72;
          ctx.font = `600 ${Math.max(8, Math.floor(cellPx * 0.42))}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sym, x + cellPx / 2, y + cellPx / 2);
          ctx.globalAlpha = 1;
        }
      }

      if (options.includeProgress) {
        const pStatus = project.progress[idx] ?? 0;
        if (pStatus === 2) {
          ctx.strokeStyle = hex ? getContrastTextColor(hex) : '#059669';
          ctx.lineWidth = Math.max(1.5, cellPx * 0.08);
          ctx.beginPath();
          ctx.moveTo(x + cellPx * 0.25, y + cellPx * 0.55);
          ctx.lineTo(x + cellPx * 0.44, y + cellPx * 0.74);
          ctx.lineTo(x + cellPx * 0.78, y + cellPx * 0.3);
          ctx.stroke();
        } else if (pStatus === 1) {
          ctx.fillStyle = '#D97706';
          ctx.beginPath();
          ctx.arc(x + cellPx * 0.8, y + cellPx * 0.2, Math.max(2, cellPx * 0.1), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Gridlines
  if (options.includeGridLines) {
    for (let c = 0; c <= project.cols; c++) {
      const x = originX + c * cellPx;
      const major = c % 5 === 0 || c === project.cols;
      ctx.strokeStyle = major ? '#64748B' : '#CBD5E1';
      ctx.lineWidth = major ? 1.25 : 0.65;
      ctx.beginPath();
      ctx.moveTo(x, originY);
      ctx.lineTo(x, originY + gridH);
      ctx.stroke();
    }
    for (let r = 0; r <= project.rows; r++) {
      const y = originY + r * cellPx;
      const major = r % 5 === 0 || r === project.rows;
      ctx.strokeStyle = major ? '#64748B' : '#CBD5E1';
      ctx.lineWidth = major ? 1.25 : 0.65;
      ctx.beginPath();
      ctx.moveTo(originX, y);
      ctx.lineTo(originX + gridW, y);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.strokeRect(originX, originY, gridW, gridH);
  }

  // Colour Legend
  if (options.includeLegend && stats.length > 0) {
    const legendTop = originY + gridH + 24;
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Colour Legend', padding, legendTop);

    const colWidth = Math.floor((width - padding * 2) / legendCols);
    stats.forEach((stat, idx) => {
      const colIdx = idx % legendCols;
      const rowIdx = Math.floor(idx / legendCols);
      const lx = padding + colIdx * colWidth;
      const ly = legendTop + 26 + rowIdx * legendItemH;

      ctx.fillStyle = stat.color.hex;
      ctx.fillRect(lx, ly, 16, 16);
      ctx.strokeStyle = '#CBD5E1';
      ctx.strokeRect(lx, ly, 16, 16);

      ctx.fillStyle = getContrastTextColor(stat.color.hex);
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stat.color.symbol, lx + 8, ly + 8);

      ctx.fillStyle = '#0F172A';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'left';
      const label = stat.color.brandCode
        ? `${stat.color.name} (${stat.color.brandCode})`
        : stat.color.name;
      ctx.fillText(`${label} • ${stat.color.hex} (${stat.count})`, lx + 24, ly + 8);
    });
  }

  return canvas;
}

export function exportProjectAsImage(
  project: Project,
  options: ExportOptions,
): void {
  const canvas = renderExportCanvas(project, options);
  const mime = options.format === 'jpg' ? 'image/jpeg' : 'image/png';
  const ext = options.format === 'jpg' ? 'jpg' : 'png';
  const dataUrl = canvas.toDataURL(mime, 0.95);
  triggerBrowserDownload(dataUrl, `${slugify(project.name)}-pattern.${ext}`);
}

/**
 * Generates sharp vector multi-page PDF using jsPDF.
 */
export function buildProjectPdf(
  project: Project,
  options: ExportOptions,
): jsPDF {
  const format =
    options.paperSize === 'custom'
      ? [
          Math.max(80, options.customWidthMm),
          Math.max(80, options.customHeightMm),
        ]
      : options.paperSize;

  const doc = new jsPDF({
    orientation: options.orientation,
    unit: 'mm',
    format,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;

  const stats = computePaletteStats(project.cells, project.palette, project.progress)
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const paletteByHex = new Map<string, PaletteColor>();
  for (const p of project.palette) paletteByHex.set(p.hex.toUpperCase(), p);

  const physW = computePhysicalSpan(
    project.cols,
    project.sheetConfig.cellWidth,
    project.sheetConfig.spacing,
  );
  const physH = computePhysicalSpan(
    project.rows,
    project.sheetConfig.cellHeight,
    project.sheetConfig.spacing,
  );
  const progSummary = computeProgressSummary(
    project.progress,
    project.cells,
    project.cols,
    project.rows,
  );

  // Page 1: Header + Overview + Optional Original Artwork
  drawPdfHeader(doc, project, physW, physH, progSummary, options, margin, pageW);

  const cursorY = margin + 20;

  if (options.includeOriginal && project.originalImageDataUrl) {
    const boxSize = 36;
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(pageW - margin - boxSize - 2, cursorY, boxSize + 2, boxSize + 8, 2, 2, 'FD');
    try {
      const imgFormat = project.originalImageDataUrl.includes('image/jpeg')
        ? 'JPEG'
        : 'PNG';
      doc.addImage(
        project.originalImageDataUrl,
        imgFormat,
        pageW - margin - boxSize - 1,
        cursorY + 1,
        boxSize,
        boxSize,
      );
    } catch {
      // Skip original image inset gracefully if browser data URL cannot embed
    }
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Original Artwork', pageW - margin - boxSize / 2 - 1, cursorY + boxSize + 5, {
      align: 'center',
    });
  }

  // Overview grid on Page 1 when not split, or compact overview before tiles
  const availW =
    pageW - margin * 2 - (options.includeOriginal && project.originalImageDataUrl ? 44 : 0);
  const availH = pageH - cursorY - margin - (options.includeLegend ? 46 : 12);

  drawPdfGridBlock({
    doc,
    project,
    paletteByHex,
    options,
    startCol: 1,
    endCol: project.cols,
    startRow: 1,
    endRow: project.rows,
    x: margin,
    y: cursorY,
    maxW: Math.max(60, availW),
    maxH: Math.max(60, availH),
  });

  // Colour Legend Page / Section
  if (options.includeLegend && stats.length > 0) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(`${project.name} — Colour Legend (${stats.length} colours)`, margin, margin + 6);

    let ly = margin + 15;
    const rowH = 8.5;
    for (const stat of stats) {
      if (ly + rowH > pageH - margin) {
        doc.addPage();
        ly = margin + 8;
      }
      const rgb = hexToRgb(stat.color.hex);
      doc.setFillColor(rgb.r, rgb.g, rgb.b);
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin, ly, 6, 6, 'FD');

      doc.setFont('courier', 'bold');
      doc.setFontSize(8);
      const contrast = getContrastTextColor(stat.color.hex) === '#FFFFFF' ? 255 : 15;
      doc.setTextColor(contrast, contrast, contrast);
      doc.text(stat.color.symbol, margin + 3, ly + 4.3, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      const brandPart = stat.color.brandCode ? ` [${stat.color.brandCode}]` : '';
      doc.text(`${stat.color.name}${brandPart}`, margin + 10, ly + 4.5);

      doc.setFont('courier', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(
        `${stat.color.hex}  |  ${stat.count} cells (${stat.percentage}%)`,
        pageW - margin,
        ly + 4.5,
        { align: 'right' },
      );

      ly += rowH;
    }
  }

  // Multi-page tiled printable sheets
  if (options.splitPages) {
    const tileCols = Math.max(5, options.cellsPerPageCols);
    const tileRows = Math.max(5, options.cellsPerPageRows);
    const pageColsCount = Math.ceil(project.cols / tileCols);
    const pageRowsCount = Math.ceil(project.rows / tileRows);

    for (let pr = 0; pr < pageRowsCount; pr++) {
      for (let pc = 0; pc < pageColsCount; pc++) {
        const startCol = pc * tileCols + 1;
        const endCol = Math.min(project.cols, (pc + 1) * tileCols);
        const startRow = pr * tileRows + 1;
        const endRow = Math.min(project.rows, (pr + 1) * tileRows);

        doc.addPage();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text(
          `${project.name} — Tile (${pc + 1}, ${pr + 1}) of ${pageColsCount}×${pageRowsCount}`,
          margin,
          margin + 5,
        );
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        doc.text(
          `Columns ${startCol}–${endCol}  •  Rows ${startRow}–${endRow}`,
          margin,
          margin + 10.5,
        );

        drawPdfGridBlock({
          doc,
          project,
          paletteByHex,
          options,
          startCol,
          endCol,
          startRow,
          endRow,
          x: margin,
          y: margin + 15,
          maxW: pageW - margin * 2,
          maxH: pageH - margin * 2 - 15,
        });
      }
    }
  }

  return doc;
}

export function exportProjectAsPdf(
  project: Project,
  options: ExportOptions,
): void {
  const doc = buildProjectPdf(project, options);
  doc.save(`${slugify(project.name)}-pattern.pdf`);
}

function drawPdfHeader(
  doc: jsPDF,
  project: Project,
  physW: number,
  physH: number,
  progSummary: ReturnType<typeof computeProgressSummary>,
  options: ExportOptions,
  margin: number,
  pageW: number,
): void {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(project.name, margin, margin + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const info = [
    `Grid: ${project.cols} × ${project.rows}`,
    `Physical: ${formatUnitLabel(physW, project.sheetConfig.unit)} × ${formatUnitLabel(physH, project.sheetConfig.unit)}`,
  ];
  if (options.includeProgress) {
    info.push(
      `Progress: ${progSummary.completed}/${progSummary.totalCells} (${progSummary.percent}%)`,
    );
  }
  doc.text(info.join('   |   '), margin, margin + 11.5);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('PixelGrid Studio', pageW - margin, margin + 5, { align: 'right' });
}

function drawPdfGridBlock(params: {
  doc: jsPDF;
  project: Project;
  paletteByHex: Map<string, PaletteColor>;
  options: ExportOptions;
  startCol: number;
  endCol: number;
  startRow: number;
  endRow: number;
  x: number;
  y: number;
  maxW: number;
  maxH: number;
}): void {
  const {
    doc,
    project,
    paletteByHex,
    options,
    startCol,
    endCol,
    startRow,
    endRow,
    x,
    y,
    maxW,
    maxH,
  } = params;

  const colCount = endCol - startCol + 1;
  const rowCount = endRow - startRow + 1;
  const rulerMm = options.includeRulers ? 7.5 : 0;

  const cellMm = Math.min(
    (maxW - rulerMm) / colCount,
    (maxH - rulerMm) / rowCount,
  );
  const gridX = x + rulerMm;
  const gridY = y + rulerMm;
  const gridW = colCount * cellMm;
  const gridH = rowCount * cellMm;

  // Rulers
  if (options.includeRulers) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.rect(gridX, y, gridW, rulerMm, 'FD');
    doc.rect(x, gridY, rulerMm, gridH, 'FD');

    doc.setFont('courier', 'normal');
    const fontPt = Math.min(7.5, Math.max(4.5, cellMm * 1.3));
    doc.setFontSize(fontPt);
    doc.setTextColor(51, 65, 85);

    const stepC = cellMm < 4 ? 5 : 1;
    for (let c = startCol; c <= endCol; c++) {
      if (stepC > 1 && c !== startCol && c % stepC !== 0 && c !== endCol) continue;
      const cx = gridX + (c - startCol + 0.5) * cellMm;
      doc.text(String(c), cx, y + rulerMm * 0.65, { align: 'center' });
    }

    const stepR = cellMm < 4 ? 5 : 1;
    for (let r = startRow; r <= endRow; r++) {
      if (stepR > 1 && r !== startRow && r % stepR !== 0 && r !== endRow) continue;
      const ry = gridY + (r - startRow + 0.65) * cellMm;
      doc.text(String(r), x + rulerMm / 2, ry, { align: 'center' });
    }
  }

  // Cells
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const idx = (r - 1) * project.cols + (c - 1);
      const hex = project.cells[idx];
      const cx = gridX + (c - startCol) * cellMm;
      const cy = gridY + (r - startRow) * cellMm;

      if (hex) {
        const rgb = hexToRgb(hex);
        doc.setFillColor(rgb.r, rgb.g, rgb.b);
        doc.rect(cx, cy, cellMm, cellMm, 'F');
      }

      if (options.includeCoordinates && cellMm >= 5.5) {
        const darkText = !hex || getContrastTextColor(hex) === '#0F172A';
        doc.setTextColor(darkText ? 30 : 255, darkText ? 41 : 255, darkText ? 59 : 255);
        doc.setFont('courier', 'normal');
        doc.setFontSize(Math.min(5.5, cellMm * 0.72));
        doc.text(`${c},${r}`, cx + cellMm / 2, cy + cellMm * 0.62, { align: 'center' });
      } else if (hex && options.includeLegend && cellMm >= 4.2) {
        const sym = paletteByHex.get(hex.toUpperCase())?.symbol;
        if (sym) {
          const darkText = getContrastTextColor(hex) === '#0F172A';
          doc.setTextColor(darkText ? 15 : 255, darkText ? 23 : 255, darkText ? 42 : 255);
          doc.setFont('courier', 'bold');
          doc.setFontSize(Math.min(7, cellMm * 1.1));
          doc.text(sym, cx + cellMm / 2, cy + cellMm * 0.66, { align: 'center' });
        }
      }

      if (options.includeProgress && (project.progress[idx] ?? 0) === 2) {
        const darkTick = !hex || getContrastTextColor(hex) === '#0F172A';
        doc.setDrawColor(darkTick ? 5 : 255, darkTick ? 150 : 255, darkTick ? 105 : 255);
        doc.setLineWidth(Math.max(0.25, cellMm * 0.08));
        doc.line(cx + cellMm * 0.25, cy + cellMm * 0.55, cx + cellMm * 0.44, cy + cellMm * 0.74);
        doc.line(cx + cellMm * 0.44, cy + cellMm * 0.74, cx + cellMm * 0.76, cy + cellMm * 0.3);
      }
    }
  }

  // Gridlines
  if (options.includeGridLines) {
    for (let i = 0; i <= colCount; i++) {
      const gx = gridX + i * cellMm;
      const absCol = startCol + i - 1;
      const major = i === 0 || i === colCount || absCol % 5 === 0;
      doc.setDrawColor(major ? 100 : 203, major ? 116 : 213, major ? 139 : 225);
      doc.setLineWidth(major ? 0.3 : 0.12);
      doc.line(gx, gridY, gx, gridY + gridH);
    }
    for (let i = 0; i <= rowCount; i++) {
      const gy = gridY + i * cellMm;
      const absRow = startRow + i - 1;
      const major = i === 0 || i === rowCount || absRow % 5 === 0;
      doc.setDrawColor(major ? 100 : 203, major ? 116 : 213, major ? 139 : 225);
      doc.setLineWidth(major ? 0.3 : 0.12);
      doc.line(gridX, gy, gridX + gridW, gy);
    }
  } else {
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.rect(gridX, gridY, gridW, gridH, 'S');
  }
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  triggerBrowserDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function triggerBrowserDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'pixelgrid'
  );
}
