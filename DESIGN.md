# Design System — OpsPulse (`DESIGN.md`)

## 1. Visual Direction
**OpsPulse** follows a restrained **Operate-mode** visual system tailored for service monitoring and SLA dispatch workflows built strictly on **Bootstrap 5.3** SCSS customization (`src/styles/main.scss`) and **Bootstrap Icons**.

## 2. Color Tokens
| Role | Token / Value | Usage |
| :--- | :--- | :--- |
| Navigation Rail | `--ops-rail-bg: #0f1e36` | Desktop left rail & mobile offcanvas drawer |
| Page Canvas | `$body-bg: #f4f6f9` | Main operational workspace background |
| Work Surface | `--ops-surface: #ffffff` | Tables, panels, forms, offcanvas drawers |
| Hairline Border | `--ops-border: #d8e0eb` | `1px` panel and table cell borders |
| Primary Action | `$primary: #0b57d0` | Primary buttons, active navigation state, focus rings |
| Healthy State | `--ops-healthy-bg: #ecfdf3` / `--ops-healthy-ink: #166534` | `HEALTHY`, `RESOLVED`, `MET` pills |
| Degraded / Risk | `--ops-degraded-bg: #fef3c7` / `--ops-degraded-ink: #92400e` | `DEGRADED`, `AT_RISK`, `OPEN` pills |
| Critical / Breach | `--ops-critical-bg: #fee2e2` / `--ops-critical-ink: #991b1b` | `CRITICAL`, `P1`, `BREACHED` pills |

## 3. Typography & Tabular Rhythm
- **UI & Headings:** `Be Vietnam Pro` (Vietnamese diacritics safe) with system sans fallback.
- **Code / IDs / Logs:** `JetBrains Mono` with `font-variant-numeric: tabular-nums` (`14px` / `13px` in dense tables and log surfaces).
- **Tabular Alignment:** `.tabular-nums` enforces fixed-width digits across uptime, latency, error rates, SLA countdowns, and checklist completion percentages.

## 4. Layout & Accessibility
- **Breakpoints:** Persistent `256px` left rail at `>= 992px` (`lg`), collapsing into a Bootstrap Offcanvas drawer below `992px`; responsive tables wrapped in `.table-responsive`; `40–44px` minimum interactive target heights.
- **Accessibility:** Explicit `<label for>` bindings, non-color-only status pills (icon + text), keyboard `:focus-visible` ring (`2px solid #2563eb`), and `prefers-reduced-motion: reduce` support.
