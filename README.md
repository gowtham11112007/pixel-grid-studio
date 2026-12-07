# PixelGrid Studio

> **Turn Every Pixel Into a Perfect Pattern.**

A clean, local-first **Paper Fit Verifier & Drawing Guide** built with React, TypeScript, Tailwind CSS, HTML5 Canvas, IndexedDB, and jsPDF.

## Core Workflow
1. **Upload & Verify Paper Fit:** Upload any pixel-art drawing, cross-stitch chart, or graph-paper illustration (`PNG`, `JPG`, `JPEG`, `WEBP`), enter your physical paper dimensions (e.g., `21 × 30` 1 cm squares), and immediately verify whether it fits 1:1, scales proportionally without clipping edges, or needs a larger sheet.
2. **Paper Drawing Guide:** Follow exact 1-based `(Col, Row)` coordinates along synchronized Top & Left rulers using **Row-by-Row** run-length instructions, **Colour Spotlight** isolation, and independent **Mark Drawn** progress tracking.
3. **Saved Guides & Print/Export:** Guides persist automatically in browser IndexedDB (`pixelgrid-studio-db`) and export to multi-page tiled PDF, PNG, JPG, CSV coordinates, or portable JSON.

## Development & Verification
```bash
npm install
npm run dev        # Start local Vite dev server
npm run typecheck  # Strict TypeScript check
npm run lint       # ESLint check
npm test           # Run Vitest unit & integration suite
npm run build      # Build production bundle in dist/
```

See [docs/INDEX.md](./docs/INDEX.md) for architecture and design details.
