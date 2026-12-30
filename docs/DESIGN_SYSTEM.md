# WealthTracker design system

The [Essentials source map](ESSENTIALS.md) records optional native references. The web UI uses React 19, HTML, CSS, Emotion, and the app's own Material 3 tokens under `src/design-system/` (not MUI).

## Aesthetic & backgrounds

The workspace uses a **Material 3 Obsidian-Slate Glassmorphism** surface language layered over [PixelAuraBackground.jsx](../src/components/layout/PixelAuraBackground.jsx):

- **`pixel-live` (default):** Fixed 60fps HTML5 `<canvas>` rendering slowly drifting aurora orbs and silk ribbons with subtle desktop pointer parallax and an SVG film-grain overlay. Respects `prefers-reduced-motion` (pauses loop and renders a static frame) and cleans up rAF/observers on unmount.
- **`market-grid`:** Static obsidian base with faint emerald/crimson corner glows and an SVG wireframe grid/polylines.
- **`matte`:** Solid flat `#121214` (light/AMOLED equivalents in [pixel-aura.css](../src/components/layout/pixel-aura.css)) with zero canvas or blur overhead.

Glass cards and chrome use `--wt-glass-bg`, `--wt-glass-blur`, hairline borders, and top specular highlights defined in `src/styles/variables.css`, with solid overrides in Matte mode. All currency, percentage, and numeric columns use `font-variant-numeric: tabular-nums`.

## Appearance

Top-bar controls (persisted in `localStorage`) include:

- **Background mode switcher:** Segmented pill (`Pixel Live` | `Market Grid` | `Matte M3`).
- **Privacy blur toggle (eye icon):** Sets `data-privacy-blur="true"` to visually blur displayed currency amounts (`.privacy-blur` and matched money selectors in [globals.css](../src/styles/globals.css)). This is casual screen-shoulder masking, not cryptographic or screen-reader hiding.
- **Palette picker ([ThemePicker.jsx](../src/features/settings/appearance/ThemePicker.jsx)):** Previews and saves System / Light / Dark / AMOLED mode, accent presets, custom six-digit hex, local image color extraction (≤ 10 MiB PNG/JPEG/WebP, sampled at ≤ 96×96, never stored), and Roboto Flex vs system font.

- `src/design-system/theme/preferences.js` stores mode, accent, customAccent, systemFont, backdrop mode, and privacy blur. Invalid values fall back safely.
- `palette.js` generates HCT tonal roles with [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) `0.3.0`, maintaining contrast-tested foreground/surface pairs and AMOLED pitch-black containers.
- Default typeface is bundled Roboto Flex (`@fontsource-variable/roboto-flex`); licensed notices ship in `public/third-party/`.

## Components

| Source under `src/` | Role & accessibility |
| --- | --- |
| `design-system/Icon.jsx` | Local Material Symbols Rounded masks. Supply accessible names on parent controls. |
| `design-system/components/Controls.jsx` | `Button`, `IconButton`, `ConnectedGroup`, `Switch`, `TextField` (with live validation shake), `SelectField`, `ChoiceGroup`, `Slider`, and determinate `Progress`. |
| `design-system/components/Checkbox.jsx` | Controlled native checkbox (`48px` target, indeterminate support). |
| `design-system/components/Modal.jsx` | Native modal dialog (`BottomSheet` below `601px`) with Escape/outside dismiss, focus restore, scroll lock, and `contentLabel`. |
| `design-system/components/Tabs.jsx` | Keyboard-navigable tabs (Arrow wrap, Home/End, single tab stop). |
| `design-system/components/FinancialRow.jsx` | Icon, label, optional detail, and tabular amount. |
| `design-system/components/Finance.jsx` | `FinancePage`, `Summary`, `Meter`, and `EmptyState`. |
| `design-system/components/Records.jsx` | `RecordBrowser` (search terms, filter chips, sort menu) and `Records` (shared table/card columns, pagination, selection, swipe-left confirmation trigger, guarded async delete modal). |
| `design-system/components/RowActions.jsx` | Portaled overflow (`⋮`) menu per row to avoid clipping, with Arrow/Home/End/Escape handling. |
| `design-system/components/HoldToDeleteButton.jsx` | 1.2s pointer hold with visual fill progress plus keyboard fallback (`event.detail === 0`) inside the confirmation dialog. |
| `design-system/components/SkeletonFrame.jsx` | Fixed-height loading placeholder with opacity fade-in to avoid layout shift. |
| `design-system/components/ChoiceMenu.jsx` | Single-choice popover with native `SelectField` fallback. |
| `design-system/components/Chips.jsx` | `FilterChip` and removable `InputChip` (`48px` targets). |
| `design-system/components/OverlayHistory.js` | Registers open dialogs/menus with workspace Back handling. |
| `design-system/components/TrendChart.jsx` | Recharts area/line view with semantic colors and reduced-motion support. |
| `components/layout/` | Responsive shell: mobile bottom dock (`< 768px`), compact rail (`768–1023px`), wide rail (`≥ 1024px`), glass `TopNavbar`, `PixelAuraBackground`. |
| `pages/Dashboard/` | 2-column asymmetric bento layout (`Overview`, `Holdings`, `Cash flow`), lazy charts with `SkeletonFrame`, snapshot and add-asset dialogs. |

## Motion (GSAP)

[gsapMotion.js](../src/design-system/motion/gsapMotion.js) dynamically imports `gsap` on demand so initial bundle weight stays small, wraps effects in `gsap.context()` cleanup, and skips motion under `prefers-reduced-motion`:

- Circular View Transition theme reveal expanding from the toggle button (`revealThemeFromPoint`).
- Live validation error feedback (`animateValidationError`).
- Row collapse (`200ms`, `animateRowCollapse`) and empty-state rise (`220ms`, `animateEmptyStateRise`).
- Menu open fade/scale (`animateMenuOpen`) and `360ms` goal-completion burst (`fireGoalBurst`).
- Skeleton cross-fade (`SkeletonFrame`) without layout shift.

## Navigation and drafts

[workspaceHistory.js](../src/features/navigation/workspaceHistory.js) keeps opaque history keys in memory (URL unchanged). Back dismisses open dialogs first, asks before discarding changed forms or import reviews, and restores previous routes, tabs, and scroll positions. Reloading or signing out clears the in-memory history map.

## Designing from workflows

Use [WORKFLOWS.md](WORKFLOWS.md#desktop-workflow-map) for task structure:

| Task | Layout direction | Feedback & narrow screens |
| --- | --- | --- |
| Enter a payment | Amount and date first, account selector and projected balance in `FinancialRow`, option to stay unlinked | Single `BottomSheet`, explicit currency, focus restore on cancel |
| Review spending limit | Total and selectable category breakdown with `Meter` | Distinguish no limit, no spending, and excess in text |
| Review a holding | Value, cost coverage, quote source & freshness together | Responsive `RecordBrowser` cards with overflow menu |
| Correct or import records | Source, selected rows, and balance effect before confirming | Stack summaries above details; separate reversible postings from permanent deletion |
