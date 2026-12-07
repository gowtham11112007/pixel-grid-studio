# PixelGrid Studio Design System (`docs/design.md`)

Inspired by modern creative SaaS studios (Figma, Linear, Adobe Illustrator Light), PixelGrid Studio prioritizes visual calm so the user's artwork remains the hero.

## 1. Color Palette (Light Theme)
- **App Canvas / Shell:** `#F8FAFC` (`slate-50`)
- **Primary Panel / Card Surface:** `#FFFFFF` (`white`)
- **Subtle Elevated / Toolbar:** `#F1F5F9` (`slate-100`)
- **Hairline Borders:** `#E2E8F0` (`slate-200`) / `#CBD5E1` (`slate-300` active)
- **Primary Text:** `#0F172A` (`slate-900`)
- **Secondary Text:** `#475569` (`slate-600`)
- **Muted / Helper Labels:** `#64748B` (`slate-500`)
- **Primary Brand Accent:** `#4F46E5` (`indigo-600`, hover `#4338CA`)
- **Soft Accent Tint:** `#EEF2FF` (`indigo-50`)
- **Semantic Status:**
  - Success / Saved / Completed: `#059669` (`emerald-600`)
  - Warning / In Progress: `#D97706` (`amber-600`)
  - Danger / Delete / Error: `#DC2626` (`red-600`)

## 2. Typography
- **UI Font:** `Inter` (`font-sans`) — clean, legible labels (`12px`–`14px` body, `18px`–`24px` section headings).
- **Coordinate & Metric Font:** `JetBrains Mono` (`font-mono-coord`, `tabular-nums`) — used for `(col, row)`, HEX codes, ruler ticks, and physical dimensions (`cm`/`mm`/`in`).

## 3. Layout & Ergonomics
- **Top Navigation Bar (`56px`):** Brand mark, editable project title, save status pill, Undo/Redo, Help shortcut button, local User Profile menu.
- **Left Sidebar (`232px` desktop, collapsible to `64px` or drawer on mobile):** 8 clear destinations (`Dashboard`, `My Projects`, `Create New Pattern`, `Grid Editor`, `Colour Palette`, `Pattern Library`, `Export & Print`, `Settings`).
- **Cards & Controls:** `rounded-xl` (`12px`) cards, `rounded-lg` (`8px`) buttons and inputs, subtle `1px` borders instead of heavy drop shadows.
- **Accessibility:** Keyboard-focusable controls (`focus-visible:ring-2 focus-visible:ring-indigo-500`), ARIA labels on all icon buttons, high contrast ratios (`>= 4.5:1`), and non-color indicators (checkmarks/badges) for progress tracking.
