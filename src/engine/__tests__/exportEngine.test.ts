import { describe, expect, it } from 'vitest';
import { createBlankProject } from '../../storage/projectRepo';
import { buildProjectPdf, generateProjectCsv } from '../exportEngine';
import type { ExportOptions } from '../../types/project';

describe('Export engine (CSV & Multi-page PDF)', () => {
  it('generates 1-based CSV rows and columns accurately', () => {
    const proj = createBlankProject({ name: 'Test Export', cols: 3, rows: 2 });
    proj.cells[0] = '#345678';
    proj.progress[0] = 2;

    const csv = generateProjectCsv(proj);
    const lines = csv.trim().split('\n');
    expect(lines.length).toBe(1 + 6);
    expect(lines[1]).toContain('1,1,"(1, 1)"');
    expect(lines[1]).toContain('#345678');
    expect(lines[1]).toContain('Completed');
    expect(lines[6]).toContain('2,3,"(3, 2)"');
  });

  it('builds single-page and multi-page tiled PDF documents', () => {
    const proj = createBlankProject({ name: 'Large Pattern', cols: 40, rows: 45 });
    proj.cells[0] = '#4F46E5';

    const opts: ExportOptions = {
      format: 'pdf',
      paperSize: 'a4',
      orientation: 'portrait',
      customWidthMm: 210,
      customHeightMm: 297,
      splitPages: true,
      cellsPerPageCols: 20,
      cellsPerPageRows: 25,
      includeOriginal: false,
      includeRulers: true,
      includeLegend: true,
      includeCoordinates: false,
      includeProgress: true,
      includeGridLines: true,
      scaleFactor: 1,
    };

    const doc = buildProjectPdf(proj, opts);
    // 1 overview page + 1 legend page + (2x2 = 4) tile pages = 6 pages
    expect(doc.getNumberOfPages()).toBe(6);
  });
});
