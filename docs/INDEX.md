# PixelGrid Studio Documentation Index

> **Tagline:** *Turn Every Pixel Into a Perfect Pattern.*

## Documentation Map
- [Design Language & UI Standards](./design.md) — Visual tokens, typography, layout ergonomics, accessibility, and responsive rules.
- [Architecture Overview](./architecture.md) — Engine separation, 1-based coordinate invariants, IndexedDB persistence, and state undo/redo model.
- [Changelog](../CHANGELOG.md) — Versioned record of implemented capabilities and verification runs.

## Core Engineering Invariants
1. **1-Based Coordinates Everywhere:** Columns run `1..cols` (left → right); rows run `1..rows` (top → bottom). Zero-indexed array slots (`rowIdx * cols + colIdx`) are strictly internal to `src/engine/`.
2. **Independent Progress State:** Cell completion status (`not_started` | `in_progress` | `completed`) lives in a separate array (`progress: ProgressStatus[]`) and never alters cell colors.
3. **Single Transform Source of Truth:** Canvas hit-testing, selection overlays, and Top/Left rulers all compute positions from `src/engine/coordinates.ts`.
4. **Validated Local-First Persistence:** Every project mutation and JSON import is schema-validated before saving into IndexedDB (`pixelgrid-studio-db`).
