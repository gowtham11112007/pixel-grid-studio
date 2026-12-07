# PixelGrid Studio Design System (`docs/design.md`)

A warm, tactile **Architectural Drafting Studio** interface inspired by physical graph paper, Linear, and precision hardware tools — avoiding generic purple/slate SaaS templates so the user's artwork remains crisp and legible.

## 1. Studio Color Palette
- **Drafting Desk Backdrop:** `#F3F1EC` with subtle `16px` dot grid (`.bg-drafting-desk`)
- **Paper Card Surface:** `#FFFFFF` with warm hairline border `#E4E1D8` (`.paper-surface`)
- **Elevated Sub-panel:** `#FAF9F6` / `#F5F3EE`
- **Primary Ink & CTAs:** `#18181B` (`zinc-900`, hover `#27272A`)
- **Secondary Text:** `#57534E` (`stone-600`)
- **Drafting Blueprint Accent (Active Rules, Crosshair, Focus):** `#2563EB` (`blue-600`)
- **Verification & Drawn Status:**
  - Exact 1:1 / Drawn: `#15803D` (`emerald/green-700`)
  - Scaled to Fit: `#B45309` (`amber-700`)
  - Cannot Draw: `#B91C1C` (`red-700`)

## 2. Typography
- **UI Font:** `Plus Jakarta Sans` (`font-sans`) — clean, geometric human proportions.
- **Coordinate & Metric Font:** `JetBrains Mono` (`font-mono-coord`, `tabular-nums`) — crisp alignment for `(col, row)`, ruler ticks, and physical dimensions (`cm`/`mm`/`in`).

## 3. Workspace Ergonomics
- **Single-Row Top Studio Header (`56px`):** Brand mark, centered 4-tab workflow switcher (`Upload & Verify`, `Drawing Guide`, `Saved Guides`, `Print & Export`), active guide indicator, Undo/Redo, and Help.
- **No Wasted Left Sidebar:** Maximizes horizontal canvas room for 21×30 and larger paper sheets.
- **Tactile Paper Canvas:** Renders the grid as a physical white paper sheet resting on the warm drafting desk with blueprint-cobalt active ruler guides and floating glassmorphic coordinate HUD.
