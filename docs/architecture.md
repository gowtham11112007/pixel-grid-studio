# PixelGrid Studio Architecture (Paper Drawing Guide)

## 1. Focused Workflow
PixelGrid Studio centers on a simple 3-step physical paper drawing workflow:
1. **Upload & Verify (`src/views/CreatePatternView.tsx` + `src/engine/paperVerifier.ts`):** Upload an image, enter your physical paper grid (`Columns × Rows`, e.g., `21 × 30` 1 cm squares), and immediately verify whether it fits 1:1 (`fits_exact`), scales proportionally without cutting off edges (`fits_scaled`), or cannot be drawn clearly (`cannot_draw`).
2. **Paper Drawing Guide (`src/views/EditorView.tsx` + `src/components/editor/GridCanvas.tsx`):** Follow a calm, uncluttered paper guide with 1-based Top & Left rulers, **Row-by-Row** run-length instructions (`generateRowInstructions`), **Colour Spotlight** isolation, coordinate lookup, and independent **Drawn Progress** check-offs.
3. **Saved Guides & Print (`src/views/ProjectsView.tsx` + `src/views/ExportView.tsx`):** Reopen saved guides from IndexedDB (`pixelgrid-studio-db`) or print/export PDF, PNG, JPG, and CSV sheets.

## 2. Core Invariants
- **1-Based Coordinates Everywhere:** Columns run `1..cols` left → right; rows run `1..rows` top → bottom.
- **No Unwanted Cropping on Paper Fit:** Oversized drawings are verified and proportionally scaled inside the target paper grid (`24×29` Penguin → `21×25` centered on `21×30` paper) rather than slicing off columns or rows.
- **Independent Progress Tracking:** `progress: ProgressStatus[]` (`0` = Not started, `1` = In progress, `2` = Drawn) never alters `cells: (string | null)[]`.
