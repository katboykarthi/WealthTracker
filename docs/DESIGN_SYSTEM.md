# WealthTracker design system

The [Essentials source map](ESSENTIALS.md) records optional native references. The web UI uses React 19, HTML, CSS, Emotion, and the app's own Material 3 tokens under `src/design-system/` (not MUI).

## Aesthetic & backgrounds

The workspace uses a **Material 3 Obsidian-Slate Glassmorphism** surface language layered over [PixelAuraBackground.jsx](../src/components/layout/PixelAuraBackground.jsx):

- **`pixel-live` (default):** Fixed 60fps HTML5 `<canvas>` rendering slowly drifting aurora orbs and silk ribbons with subtle desktop pointer parallax and an SVG film-grain overlay. Respects `prefers-reduced-motion` (pauses loop and renders a static frame), hides film grain under `prefers-reduced-motion` / `prefers-reduced-transparency`, pauses `requestAnimationFrame` when `document.hidden`, and cleans up rAF/observers on unmount.
- **`night-window` (opt-in):** Zero-byte CSS directional horizon glow (obsidian-midnight base with warm amber lighting for progress/active chrome, subtle read-only `data-ambient-phase` `day` / `dusk` / `night` set on mount, no polling timers) while preserving semantic green/red strictly for gain/loss and income/expense. Supports Dark, Light, AMOLED, and Matte fallbacks.
- **`teal-brass` (`Teal & Mustard`, opt-in):** 60-30-10 palette preset (`60%` deep dark teal `#0b2429`, `30%` warm cream `#f5efe2`, `10%` mustard `#d9a426` strictly on primary CTA/active ring) with zero raster image bytes and Light/AMOLED variants while keeping semantic green/red strictly for gain/loss and income/expense.
- **`market-grid`:** Static obsidian base with faint emerald/crimson corner glows and an SVG wireframe grid/polylines.
- **`rose` (`Rose-Espresso`):** Fixed light editorial palette; disables unsupported Color mode and Palette controls while active.
- **`matte`:** Solid flat `#121214` (light/AMOLED equivalents in [pixel-aura.css](../src/components/layout/pixel-aura.css)) with zero canvas, dock blur (`--wt-dock-blur: none`), Tier-1/Tier-2 blur (`none`), or modal scrim blur (`--wt-modal-scrim-blur: none`).

Glass cards and chrome use explicit two-tier elevation defined in `src/styles/variables.css`: **Tier 1** (`--wt-glass-tier1-bg`, `--wt-glass-tier1-blur: blur(24px) saturate(155%)`, `rgba(255, 255, 255, 0.10)` border) for floating chrome and the Dashboard secondary summary sheet, and **Tier 2** (`--wt-glass-tier2-bg`, `--wt-glass-tier2-blur: blur(16px) saturate(140%)`) for secondary panels/cards, with `--wt-radius-card: 24px` (8pt multiple), solid overrides in Matte mode, and AMOLED surface overrides. Modal scrim blur uses `--wt-modal-scrim-blur` (disabled in Matte and under `prefers-reduced-transparency: reduce`). All currency, percentage, and numeric columns use `font-variant-numeric: tabular-nums`.

## Appearance

Top-bar controls (persisted in `localStorage`) include:

- **Privacy blur toggle (eye icon):** Sets `data-privacy-blur="true"` to visually blur displayed currency amounts, percentages, quantities, FX figures, compact row amounts, progress fills, category totals, segment percentages, `.wt-summary-value` rows, and the Dashboard hero (`blur(14px)`) / Savings ring (`••` text and `blur(5px)` / `opacity: 0.45` arc) via `.privacy-blur` and matched money selectors in [globals.css](../src/styles/globals.css) (explicit specificity on `.wt-balance .wt-hero-value` and `.wt-hero-ring-wrap .wt-hero-ring-progress` prevents `:is()` from clamping blur down to `8px`). The tooltip explicitly clarifies that visual blur is casual screen-shoulder masking only — use **Hide financial details** in Appearance to redact financial DOM and assistive-tech text.
- **Appearance popover ([ThemePicker.jsx](../src/features/settings/appearance/ThemePicker.jsx)):** Compact non-modal top-right `<dialog popover="manual">` with transparent `::backdrop` containing **Background** (symmetric `2 × 3` grid of 6 backdrops), **Color mode** (System / Light / Dark / AMOLED), **Palette** (with inline six-digit hex + color picker when **Custom** is chosen), and collapsible **Customize & privacy** housing local image color extraction (≤ 10 MiB PNG/JPEG/WebP, sampled at ≤ 96×96, never stored), **Use system font** (Roboto Flex vs system font), and **Hide financial details** (`privateView` full DOM and assistive-tech redaction, also toggled via bare `P` shortcut outside text fields).

- `src/design-system/theme/preferences.js` stores mode, accent, customAccent, systemFont, backdrop mode, and privacy blur. Invalid values fall back safely.
- `palette.js` generates HCT tonal roles with [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) `0.3.0`, maintaining contrast-tested foreground/surface pairs and AMOLED pitch-black containers.
- Default typeface is bundled variable **Roboto Flex** (`@fontsource-variable/roboto-flex` `roboto-flex-latin-wdth-normal.woff2`, supporting both `wght` `100 1000` and `font-stretch: 25% 151%` for condensed bold display headings paired with normal-width sans body); licensed notices ship in `public/third-party/`.

## Components

| Source under `src/` | Role & accessibility |
| --- | --- |
| `features/auth/EntryLayout.jsx`, `EntryGate.jsx`, `entry.css` | Editorial full-bleed 60-30-10 (`#0b2429` dark teal / `#f5efe2` cream / `#d9a426` mustard CTA only) landing & onboarding shell on an 8pt grid: sticky glassmorphism bar (`blur(20px)`, cream icon contrast in Light mode), scrim gradient behind condensed bold headline (`font-stretch: 75%`, `clamp(2.35rem, 6.4vw, 4.75rem)`), 3-plane depth stack (`WEALTHTRACKER` `aria-hidden` wordmark behind sculpted Vault SVG and floating glass pill), single pure-CSS cinemagraph stream loop (hidden under `prefers-reduced-motion` / `forced-colors`), asymmetric borderless 4-tile bento grid (`--wt-shadow-soft`/`--wt-shadow-float`), onboarding 2+1 mini-bento with `Sign out` in header, and all 6 distinct auth states preserved. |
| `design-system/Icon.jsx` | Local Material Symbols Rounded masks. Supply accessible names on parent controls. |
| `design-system/components/Controls.jsx` | `Button` (merges caller `className`), `IconButton`, `ConnectedGroup`, `Switch`, `TextField` (with live validation shake), `SelectField`, `ChoiceGroup`, `ColorField`, `Slider`, and determinate `Progress`. |
| `design-system/components/Checkbox.jsx` | Controlled native checkbox (`48px` target, indeterminate support). |
| `design-system/components/Modal.jsx` | Native modal dialog (`BottomSheet` below `601px`) with Escape/outside dismiss, focus restore, scroll lock, and `contentLabel`. |
| `design-system/components/Tabs.jsx` | Keyboard-navigable tabs (Arrow wrap, Home/End, single tab stop, `44px` minimum height). |
| `design-system/components/FinancialRow.jsx` | Icon, label, optional detail, and tabular amount. |
| `design-system/components/Finance.jsx` | `FinancePage` (supports `hideTitle` to avoid repeating the top-bar heading), `Summary`, `Meter`, and `EmptyState`. |
| `design-system/components/Records.jsx` | `RecordBrowser` (search terms, filter chips, sort menu, optional `compactFilters` collapsible search/filter toolbar and `getSearchText`) and `Records` (shared table/card columns, optional `compactRows` container-query mobile list with `Select`/`Done` toggle, `.wt-compact-select-page` keeping desktop `Select page` visible at `>= 40.01rem`, `.wt-compact-name` `overflow-wrap: anywhere`, `will-change: transform` scoped to `[data-swiping="true"]`, `.wt-compact-stack`/`.wt-compact-sub`/`.wt-compact-progress`, tap-to-open detail modal, pagination, selection, swipe-left confirmation trigger, guarded sync/async delete modal). |
| `design-system/components/SegmentedBar.jsx` | Zero-dependency accessible horizontal distribution bar (`role="region"`, exported `SEGMENT_TONES`, optional `showLegend` prop defaulting to `true` so callers like `Insights` can render a single unified dot/label/`%`/amount list without duplicate legends). Uses largest-remainder percentages summing to `100` with `<1%` labels for tiny positive slices. |
| `design-system/components/RowActions.jsx` | Portaled overflow (`⋮`) menu per row to avoid clipping, with Arrow/Home/End/Escape handling. |
| `design-system/components/HoldToDeleteButton.jsx` | 1.2s pointer hold with visual fill progress (cancels on pointer leave/cancel or blur) plus keyboard fallback (`event.detail === 0`) inside the confirmation dialog. |
| `design-system/components/SkeletonFrame.jsx` | Fixed-height loading placeholder with opacity fade-in to avoid layout shift. |
| `design-system/components/ChoiceMenu.jsx` | Single-choice popover with native `SelectField` fallback. |
| `design-system/components/Chips.jsx` | `FilterChip` and removable `InputChip` (`48px` targets). |
| `design-system/components/OverlayHistory.js` | Registers open dialogs/menus with workspace Back handling. |
| `design-system/components/TrendChart.jsx` | Recharts composed area/bar/line view (`role="region"`, `<title>`/`<desc>`, `accessibilityLayer` enabled when not privacy-blurred, rounded `niceStep` Y-axis ticks, `11px` ticks with `interval={0}`/`minTickGap={8}` for `<= 6` cash-flow bars and `interval="preserveStartEnd"` for longer series, compact `Jul '25` formatting, wider line-chart edge padding `{ left: 16, right: 16 }`) with semantic colors and reduced-motion support. |
| `components/layout/` | Responsive shell: compact mobile bottom dock (`< 768px`, `64px` height, `5px` padding, `54px` items, `11px` labels, plus `@media (max-height: 300px)` ultra-short zoom rules at `48px` dock / `44px` items / `26px` indicator), compact rail (`768–1023px`), wide rail (`≥ 1024px`, `44px` rail toggle), compact Tier-1 glass `TopNavbar` (`52px` mobile / `60px` desktop, `--type-compact-page` title, context-aware section icon, explicit visual-blur tooltip), `PixelAuraBackground` (`pixel-live`, `night-window`, `teal-brass`, `rose`, `market-grid`, `matte`). |
| `pages/Dashboard/` | Editorial full-width hero (`--type-hero: clamp(1.75rem, 7.5vw, 4.5rem)` = `28px` at `320px` single-line INR → `72px` at `1440px`, tokenized CTA, `"No Cash Flow"` empty ring, privacy-blurred ring `••` + `blur(5px)`), single Tier-1 hairline `.wt-summary-sheet` on both **Overview** (`Total assets`, `Total invested`, `All-time cash flow`, `Total liabilities`) and **Cash flow** (Net cash flow hero + `Income`, `Expenses`, `Savings rate` sheet — zero dead `.wt-kpi-card` markup), subtle `84%` condensed `PanelTitle`, 2-column Tier-2 bento panels (`Net worth history` + `Cash flow` left, `Allocation` + hairline `Active goals` list right), `hideTitle`, 8pt macro grid (`16px` section gaps, `24px` desktop margins/radius), lazy charts with `SkeletonFrame`, accessible snapshot & monthly cash-flow tables. |
| `pages/Assets/`, `Liabilities/`, `Goals/`, `NetWorth/`, `Allocation/`, `Import/` | Phase 7 compact screens using `hideTitle`, subtle `82–84%` condensed headings (`.wt-finance h1`/`h2`), Tier-2 borderless soft-elevation glass panels (`.wt-finance-panel`, `.wt-empty`, `.wt-compact-list`, `.wt-alloc-compare`, with `forced-colors: active` border fallback): `Assets` (hero, 2-col KPIs, allocation `SegmentedBar`, compact expandable rows + detail modal with guarded Delete), `Liabilities` (hero, 2-col KPIs, repayment `Progress` bar, inline row bars + EMI, collapsible `EMI schedule & estimate`), `Goals` (total-saved hero, milestone `Progress` bar, 1-decimal `%`, `Using fallback balance`, `SavingsHistory` modal), `NetWorth` (hero, 2-col KPIs, `180px` chart + `Expand chart` modal), `Allocation` (dual horizontal actual-vs-target comparison bars with target marker), `Import`/`StatementReview` (non-breaking `10\u00a0MB`, shortened merchant names, `Original description` gated on `desc.simplified && desc.raw`, semantic gain/loss colors). |
| `features/accounts/AccountPage.jsx` | Compact account view with `hideTitle`, selected account balance hero, monthly budget spending-vs-limit `Progress` bar, and collapsible `FX quote details` disclosure (keeping `Reverse entry` visible). |
| `features/money/money-compact.css` | Compact mobile-first Money/Insights layout tokens: Tier-2 borderless soft-elevation hero & accordions (with `forced-colors: active` fallback), subtle `84%` condensed `.wt-money-chart-head h2`, single-total hero (`24px` mobile figure via `--type-compact-total`, semantic gain/loss preserved via `:where(.wt-money-hero-value)`), inline period/currency selects, content-width desktop range bar (`.wt-money-range-bar .wt-choices`), `.wt-compact-kpis-2` / 3-up KPI rows, unified `DistributionList`, and `<details>` accordions. |

## Editorial & compact density tokens

Defined in `src/styles/variables.css`:

- **Entry & condensed display tokens:** `--type-condensed-display`, `--type-condensed-heading`, `--wt-teal-60` / `--wt-cream-30` / `--wt-mustard-10`, `--wt-shadow-soft`, `--wt-shadow-float`.
- **Dashboard editorial type tiers:** `--type-hero` (`clamp(1.75rem, 7.5vw, 4.5rem)` → `28px` at `320px` single-line, `72px` at `1440px`), `--type-tier-heading` (`28px`), `--type-tier-body` (`16px`), `--type-tier-meta` (`14px`), `--type-utility-floor` (`12px` for nav/ticks/badges).
- **Compact ledger typography:** `--type-compact-total` (`24px`), `--type-compact-page` (`16px`), `--type-compact-section` (`14px`), `--type-compact-row` (`13px`), `--type-compact-amount` (`14px`), `--type-compact-meta` (`11px`).
- **Spacing, glass & chrome:** `--compact-card-pad` (`12px`), `--compact-row-min` (`56px`), `--compact-chart-h` (`176px`), `--wt-radius-card` (`24px`), `--wt-glass-border` (`rgba(255, 255, 255, 0.10)`), `--wt-glass-tier1-*`, `--wt-glass-tier2-*`, `--wt-hero-cta-bg` / `--wt-hero-cta-color`, `--wt-ambient-warm` (`#f59e0b`).
- **Defaults & names:** `Income`, `Expenses`, and `Insights` all default to `All time`. `cashFlow.js` exposes side-specific `incomeTransfers` and `expenseTransfers` counts alongside the combined total. `readableDescription(raw, displayName)` resolves manual display names first, then local bank/prose simplification (no external AI), without modifying stored `name`, IDs, dates, currencies, duplicate detection, or reconciliation.
- **Manifest & icons:** `index.html` links the local favicon; `public/manifest.webmanifest` aligns `theme_color` to `#07090e`.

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
