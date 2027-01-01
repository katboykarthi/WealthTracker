# WealthTracker design system

The [Essentials source map](ESSENTIALS.md) records optional native references. The web UI uses React 19, HTML, CSS, Emotion, and the app's own Material 3 tokens under `src/design-system/` (not MUI).

## Aesthetic & backgrounds

The workspace uses a **Material 3 Obsidian-Slate Glassmorphism** surface language layered over [PixelAuraBackground.jsx](../src/components/layout/PixelAuraBackground.jsx):

- **`pixel-live` (default):** Fixed 60fps HTML5 `<canvas>` rendering slowly drifting aurora orbs and silk ribbons with subtle desktop pointer parallax and an SVG film-grain overlay. Respects `prefers-reduced-motion` (pauses loop and renders a static frame), hides film grain under `prefers-reduced-motion` / `prefers-reduced-transparency`, pauses `requestAnimationFrame` when `document.hidden`, and cleans up rAF/observers on unmount.
- **`market-grid`:** Static obsidian base with faint emerald/crimson corner glows and an SVG wireframe grid/polylines.
- **`rose` (`Rose-Espresso`):** Fixed light editorial palette; disables unsupported Color mode and Palette controls while active.
- **`matte`:** Solid flat `#121214` (light/AMOLED equivalents in [pixel-aura.css](../src/components/layout/pixel-aura.css)) with zero canvas, dock blur (`--wt-dock-blur: none`), or modal scrim blur (`--wt-modal-scrim-blur: none`).

Glass cards and chrome use `--wt-glass-bg`, `--wt-glass-blur`, hairline borders, and top specular highlights defined in `src/styles/variables.css`, with solid overrides in Matte mode and AMOLED surface overrides. Modal scrim blur uses `--wt-modal-scrim-blur` (disabled in Matte and under `prefers-reduced-transparency: reduce`). All currency, percentage, and numeric columns use `font-variant-numeric: tabular-nums`.

## Appearance

Top-bar controls (persisted in `localStorage`) include:

- **Privacy blur toggle (eye icon):** Sets `data-privacy-blur="true"` to visually blur displayed currency amounts, percentages, quantities, and FX figures (`.privacy-blur` and matched money selectors in [globals.css](../src/styles/globals.css)). Visual blur is casual screen-shoulder masking only, not cryptographic or screen-reader hiding.
- **Appearance popover ([ThemePicker.jsx](../src/features/settings/appearance/ThemePicker.jsx)):** Compact non-modal top-right `<dialog popover="manual">` with transparent `::backdrop` containing **Background**, **Color mode** (System / Light / Dark / AMOLED), **Palette** (with inline six-digit hex + color picker when **Custom** is chosen), and collapsible **Customize & privacy** housing local image color extraction (≤ 10 MiB PNG/JPEG/WebP, sampled at ≤ 96×96, never stored), **Use system font** (Roboto Flex vs system font), and **Hide financial details** (`privateView` full DOM and assistive-tech redaction, also toggled via bare `P` shortcut outside text fields).

- `src/design-system/theme/preferences.js` stores mode, accent, customAccent, systemFont, backdrop mode, and privacy blur. Invalid values fall back safely.
- `palette.js` generates HCT tonal roles with [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) `0.3.0`, maintaining contrast-tested foreground/surface pairs and AMOLED pitch-black containers.
- Default typeface is bundled Roboto Flex (`@fontsource-variable/roboto-flex`); licensed notices ship in `public/third-party/`.

## Components

| Source under `src/` | Role & accessibility |
| --- | --- |
| `design-system/Icon.jsx` | Local Material Symbols Rounded masks. Supply accessible names on parent controls. |
| `design-system/components/Controls.jsx` | `Button`, `IconButton`, `ConnectedGroup`, `Switch`, `TextField` (with live validation shake), `SelectField`, `ChoiceGroup`, `ColorField`, `Slider`, and determinate `Progress`. |
| `design-system/components/Checkbox.jsx` | Controlled native checkbox (`48px` target, indeterminate support). |
| `design-system/components/Modal.jsx` | Native modal dialog (`BottomSheet` below `601px`) with Escape/outside dismiss, focus restore, scroll lock, and `contentLabel`. |
| `design-system/components/Tabs.jsx` | Keyboard-navigable tabs (Arrow wrap, Home/End, single tab stop, `44px` minimum height). |
| `design-system/components/FinancialRow.jsx` | Icon, label, optional detail, and tabular amount. |
| `design-system/components/Finance.jsx` | `FinancePage`, `Summary`, `Meter`, and `EmptyState`. |
| `design-system/components/Records.jsx` | `RecordBrowser` (search terms, filter chips, sort menu) and `Records` (shared table/card columns, pagination, selection, swipe-left confirmation trigger, guarded sync/async delete modal with inline failure alert). |
| `design-system/components/RowActions.jsx` | Portaled overflow (`⋮`) menu per row to avoid clipping, with Arrow/Home/End/Escape handling. |
| `design-system/components/HoldToDeleteButton.jsx` | 1.2s pointer hold with visual fill progress (cancels on pointer leave/cancel or blur) plus keyboard fallback (`event.detail === 0`) inside the confirmation dialog. |
| `design-system/components/SkeletonFrame.jsx` | Fixed-height loading placeholder with opacity fade-in to avoid layout shift. |
| `design-system/components/ChoiceMenu.jsx` | Single-choice popover with native `SelectField` fallback. |
| `design-system/components/Chips.jsx` | `FilterChip` and removable `InputChip` (`48px` targets). |
| `design-system/components/OverlayHistory.js` | Registers open dialogs/menus with workspace Back handling. |
| `design-system/components/TrendChart.jsx` | Recharts composed area/bar/line view (`role="region"`, `<title>`/`<desc>`, `accessibilityLayer` enabled when not privacy-blurred) with semantic colors and reduced-motion support. |
| `components/layout/` | Responsive shell: mobile bottom dock (`< 768px`, `12px` labels), compact rail (`768–1023px`), wide rail (`≥ 1024px`, `44px` rail toggle), glass `TopNavbar`, `PixelAuraBackground`. |
| `pages/Dashboard/` | 2-column asymmetric bento layout (`Overview`, `Holdings`, `Cash flow`), lazy charts with `SkeletonFrame`, accessible snapshot & monthly cash-flow tables, snapshot and add-asset dialogs. |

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
