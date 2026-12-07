import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllStudioData,
  createBlankProject,
  deleteProject,
  duplicateProject,
  getProject,
  importProjectFromJson,
  listProjects,
  resetDbConnectionForTests,
  saveProject,
  validateProject,
} from '../projectRepo';

describe('IndexedDB project repository & schema validation', () => {
  beforeEach(async () => {
    resetDbConnectionForTests();
    await clearAllStudioData();
  });

  it('persists, lists, duplicates, and deletes projects reliably', async () => {
    const proj = createBlankProject({ name: 'Bead Flower', cols: 12, rows: 10 });
    proj.cells[0] = '#345678';
    proj.progress[0] = 2;

    await saveProject(proj);
    const loaded = await getProject(proj.id);
    expect(loaded).toBeDefined();
    expect(loaded?.name).toBe('Bead Flower');
    expect(loaded?.cells[0]).toBe('#345678');
    expect(loaded?.progress[0]).toBe(2);

    const copy = await duplicateProject(proj.id);
    expect(copy.id).not.toBe(proj.id);
    expect(copy.name).toBe('Bead Flower (Copy)');

    const all = await listProjects();
    expect(all.length).toBe(2);

    await deleteProject(proj.id);
    const remaining = await listProjects();
    expect(remaining.length).toBe(1);
  });

  it('rejects corrupted JSON imports and out-of-bounds dimensions', async () => {
    await expect(importProjectFromJson('{bad json')).rejects.toThrow();

    expect(() =>
      validateProject({
        name: 'Broken',
        cols: 0,
        rows: 10,
        cells: [],
      }),
    ).toThrow(/Invalid grid dimensions/);

    expect(() =>
      validateProject({
        name: 'Length Mismatch',
        cols: 4,
        rows: 4,
        cells: ['#FFFFFF'],
      }),
    ).toThrow(/Invalid cell array length/);

    expect(() =>
      validateProject({
        name: 'Bad Hex',
        cols: 1,
        rows: 1,
        cells: ['not-a-color'],
      }),
    ).toThrow(/Invalid hex color/);
  });
});
