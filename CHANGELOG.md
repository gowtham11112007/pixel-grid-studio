# Changelog

All notable changes to **PixelGrid Studio** are documented in this file.

## [1.1.0] - 2026-12-07
### Changed (Streamlined Paper Fit Verifier & Drawing Guide)
- **Paper Drawability Verifier (`src/engine/paperVerifier.ts`):** Added `verifyPaperDrawability` to check uploaded drawings against user paper dimensions (`paperCols × paperRows`) before opening the guide — returning `fits_exact` (1:1 centered), `fits_scaled` (proportional fit preserving full silhouette without slicing off edges, e.g. `24×29` Penguin → `21×25` inside `21×30` paper), or `cannot_draw` (blocks tiny grids like `8×10` with minimum recommended dimensions).
- **Row-by-Row Drawing Guide (`generateRowInstructions`, `src/views/EditorView.tsx`):** Replaced complex pixel-art editor tools (brush, bucket, eraser, mirror, rotate, insert/delete row/col) with a focused Paper Drawing Guide featuring Row-by-Row left-to-right run-length steps, **Focus Row**, **Colour Spotlight** dimming, and **Mark Drawn** tracking.
- **Streamlined Navigation (`src/components/layout/Sidebar.tsx`, `TopBar.tsx`, `App.tsx`):** Simplified the app to 4 core destinations (`Upload & Verify`, `Drawing Guide`, `Saved Guides`, `Print & Export`), landing directly on `Upload & Verify` with `21 × 30` (1 cm paper) as the default preset.
- **Auto-Fit Canvas & Ruler Polish (`src/components/editor/GridCanvas.tsx`, `CreatePatternView.tsx`):** Automatically fits newly opened guides inside the visible canvas pane and prevents adjacent mini-ruler label collisions (`1 5 10 15 21`).

## [1.0.0] - 2026-12-07
### Added
- Initial Vite + React + TypeScript + Tailwind + IndexedDB + jsPDF implementation, coordinate engine, graph-paper-aware grid converter, and export engine.
