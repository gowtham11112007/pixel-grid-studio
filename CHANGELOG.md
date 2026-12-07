# Changelog

All notable changes to **PixelGrid Studio** are documented in this file.

## [1.3.0] - 2026-12-07
### Changed (Pro Flow Cleanup, Print Switcher & Studio Polish)
- **Clean Header Flow (`src/components/layout/TopBar.tsx`):** Removed the redundant saved-guide switcher pill from the left brand area and scoped guide title / Save / Undo / Redo actions strictly to the `Drawing Guide` view so `Upload & Verify`, `Saved Guides`, and `Print & Export` stay clean and distraction-free.
- **Selectable Print & Export Guide (`src/views/ExportView.tsx`):** Added an interactive **Pattern to Print / Export** thumbnail switcher bar inside Print & Export so users can switch between any saved guide (instead of always exporting the most recently uploaded artwork).
- **Drafting Bench & Guide Refinements (`src/views/CreatePatternView.tsx`, `src/components/editor/GridCanvas.tsx`, `src/views/EditorView.tsx`):** Added a 3-step studio ribbon, corner crop marks on the dropzone, clickable `Graph Penguin (24×29)` sample preset, live `(col, row) · hex` coordinate hover readout on the paper preview, architectural corner registration marks, live color swatch + name in the canvas HUD, and an interactive **Row Progress Map** scrubber inside Drawing Guide.

## [1.2.0] - 2026-12-07
### Changed (Architectural Drafting Studio UI/UX Overhaul)
- **Warm Drafting Studio Design System (`docs/design.md`, `index.html`, `src/index.css`):** Replaced generic indigo/slate SaaS styling with warm drafting-desk stone (`#F3F1EC` dot-matrix surface), tactile crisp paper elevation (`.paper-surface`), `Plus Jakarta Sans` + `JetBrains Mono` typography, Obsidian Ink primary actions, and Blueprint Cobalt (`#2563EB`) drafting guides.
- **Full-Width Top Segmented Navigation (`src/components/layout/TopBar.tsx`, `src/App.tsx`):** Removed the wide left sidebar and consolidated workflow navigation (`Upload & Verify`, `Drawing Guide`, `Saved Guides`, `Print & Export`) into a sleek single-row studio header.
- **Tactile Drafting Bench (`src/views/CreatePatternView.tsx`):** Redesigned initial upload with sample pixel-art preview cards, `Side-by-Side` vs. `Zoom Paper` stage toggle, `−`/`+` dimension steppers, and a visual detail accuracy gauge.
- **Visual Row Strip & Spotlight Guide (`src/views/EditorView.tsx`, `src/components/editor/GridCanvas.tsx`):** Unified control strip, interactive clickable Row Strip preview above run-length steps, Colour Spotlight progress bars, physical paper drop shadow, and glassmorphic coordinate HUD.

## [1.1.0] - 2026-12-07
### Changed (Streamlined Paper Fit Verifier & Drawing Guide)
- **Paper Drawability Verifier (`src/engine/paperVerifier.ts`):** Added `verifyPaperDrawability` to check uploaded drawings against user paper dimensions (`paperCols × paperRows`) before opening the guide — returning `fits_exact` (1:1 centered), `fits_scaled` (proportional fit preserving full silhouette without slicing off edges, e.g. `24×29` Penguin → `21×25` inside `21×30` paper), or `cannot_draw` (blocks tiny grids like `8×10` with minimum recommended dimensions).
- **Row-by-Row Drawing Guide (`generateRowInstructions`, `src/views/EditorView.tsx`):** Replaced complex pixel-art editor tools (brush, bucket, eraser, mirror, rotate, insert/delete row/col) with a focused Paper Drawing Guide featuring Row-by-Row left-to-right run-length steps, **Focus Row**, **Colour Spotlight** dimming, and **Mark Drawn** tracking.
- **Streamlined Navigation (`src/components/layout/Sidebar.tsx`, `TopBar.tsx`, `App.tsx`):** Simplified the app to 4 core destinations (`Upload & Verify`, `Drawing Guide`, `Saved Guides`, `Print & Export`), landing directly on `Upload & Verify` with `21 × 30` (1 cm paper) as the default preset.
- **Auto-Fit Canvas & Ruler Polish (`src/components/editor/GridCanvas.tsx`, `CreatePatternView.tsx`):** Automatically fits newly opened guides inside the visible canvas pane and prevents adjacent mini-ruler label collisions (`1 5 10 15 21`).

## [1.0.0] - 2026-12-07
### Added
- Initial Vite + React + TypeScript + Tailwind + IndexedDB + jsPDF implementation, coordinate engine, graph-paper-aware grid converter, and export engine.
