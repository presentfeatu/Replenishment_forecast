---
version: 1.0.0
name: getdesign-editorial-dark
source: https://getdesign.md/
description: >
  A precision dark developer-editorial design system inspired by getdesign.md.
  Built on a deep charcoal canvas (#161618), elevated slate panels (#1d1d20),
  razor-thin 1px structural hairlines (#29292e), and a surgical acid-lime accent (#ceff00).
  Zero heavy drop shadows, zero generic purple/neon gradients — visual hierarchy comes
  from crisp typographic contrast (Geist + Geist Mono), tight structural grids, and disciplined restraint.

colors:
  background: "#161618"
  surface-card: "#1d1d20"
  surface-elevated: "#232327"
  surface-muted: "#26262a"
  border-hairline: "#29292e"
  border-strong: "#383840"
  foreground: "#ececee"
  foreground-muted: "#a0a0a8"
  foreground-subtle: "#82828b"
  foreground-dim: "#4d4d55"
  accent: "#ceff00"
  accent-hover: "#d9ff33"
  on-accent: "#161618"
  status-success: "#22c55e"
  status-warning: "#f59e0b"
  status-danger: "#ef4444"

typography:
  font-sans: '"Geist", "PingFang SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, sans-serif'
  font-mono: '"Geist Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, monospace'
  font-display: '"GeistPixel-Line", "Geist", sans-serif'
  scale:
    hero-display: { size: "clamp(2.25rem, 5vw, 3.75rem)", weight: 700, lineHeight: 1.06, letterSpacing: "-0.035em" }
    section-title: { size: "clamp(1.625rem, 3vw, 2.5rem)", weight: 600, lineHeight: 1.15, letterSpacing: "-0.025em" }
    card-title: { size: "1.125rem", weight: 600, lineHeight: 1.3, letterSpacing: "-0.015em" }
    body: { size: "0.9375rem", weight: 400, lineHeight: 1.65, letterSpacing: "0" }
    mono-eyebrow: { size: "0.75rem", weight: 500, lineHeight: 1.4, letterSpacing: "0.08em", transform: "uppercase" }
    mono-metric: { size: "1.75rem", weight: 600, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }

radii:
  xs: "2px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  pill: "9999px"
---

# Design System: GetDesign Dark Editorial (`getdesign.md` Style)

> **Usage Instruction for AI Coding Agents**: Read this `DESIGN.md` before writing or refactoring any UI. Match the exact color tokens, hairline grid architecture, typographic pairing, and restraint rules below. Never introduce generic SaaS blue/purple gradients or soft blurred drop shadows.

---

## 1. Visual Philosophy & Aesthetic Direction

- **Precision Toolmaker Aesthetic**: Feels like an engineered command center or technical publication, not a flashy marketing template.
- **Hairline-First Structure**: Separation between sections, cards, and table rows is achieved through crisp `1px solid #29292e` lines and subtle surface stepping (`#161618` → `#1d1d20` → `#232327`), **never** via thick drop shadows.
- **Surgical Acid-Lime (`#ceff00`)**: The high-voltage chartreuse accent is used sparingly (< 5% of viewport area) so every primary CTA, highlighted keyword, active tab, or key badge immediately commands attention. Always pair `#ceff00` backgrounds with `#161618` dark ink for crisp contrast.
- **Monospace Metadata Layer**: Section eyebrows (`01 // PAIN POINTS`), table headers, CLI commands, pricing tags, and financial numbers use `Geist Mono` + `tabular-nums`, creating an unmistakable data-backed, verifiable feel.

---

## 2. Color Roles & Surface Hierarchy

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Canvas** | `--color-background` | `#161618` | Page background, outer frame |
| **Card / Panel** | `--color-card` | `#1d1d20` | Primary content cards, interactive calculators, forms |
| **Elevated Surface** | `--color-surface-elevated` | `#232327` | Nested stat tiles, hover states, active sidebar items |
| **Muted Fill** | `--color-muted` | `#26262a` | Secondary pills, inactive tabs, input backgrounds |
| **Hairline Border** | `--color-border` | `#29292e` | All structural dividers, card borders, table rules |
| **Primary Ink** | `--color-foreground` | `#ececee` | Headlines, primary copy, active numbers |
| **Secondary Ink** | `--color-muted-foreground` | `#a0a0a8` | Body descriptions, subheaders |
| **Subtle Ink** | `--color-subtle` | `#82828b` | Captions, disclaimers, footnotes |
| **Signature Accent** | `--color-accent` | `#ceff00` | Primary CTA, brand highlight word, active indicator, key badge |
| **On Accent Ink** | `--color-on-accent` | `#161618` | Text/icons rendered on top of `#ceff00` |
| **Positive / Live** | `--color-success` | `#22c55e` | Verified status dots, positive ROI/savings indicators |

---

## 3. Typography & Chinese Pairing Rules

- **Headlines (`Geist` + `PingFang SC`)**: Bold (`600–700`), tightly tracked (`-0.025em` to `-0.035em`), short punchy phrasing. For English hero words or brand slugs, uppercase + tight tracking amplifies the editorial authority.
- **Metadata & Numbers (`Geist Mono`)**:
  - Section eyebrows: `12px`, uppercase, `letter-spacing: 0.08em`, prefixed with numeric indices (`01 ·` or `[01]`).
  - Financial & KPI figures: `tabular-nums` mandatory so sliders and live counters never jitter horizontally.
  - Code/formula disclosures & CLI snippets: `12px` mono on `#161618` inset blocks with `1px solid #29292e`.
- **Body Copy**: `14px–16px`, line-height `1.65`, color `#a0a0a8` (never pure `#ffffff` for long paragraphs, preventing eye strain on dark backgrounds).

---

## 4. Layout Geometry & Signature Textures

1. **Structural Grid & Hairline Frames**:
   - Centered container (`max-w-6xl` / `1152px` to `1200px`), divided into clear horizontal bands separated by `1px solid #29292e`.
   - Prefer **bento / hairline-divided grids** (e.g., `gap-px bg-[#29292e]` with `#1d1d20` cells, or `gap-4` cards with `border border-[#29292e]`).
2. **Subtle Vertical Pinstripe / Grid Texture (Hero Accent)**:
   - Optional ultra-subtle background texture on hero sections only:
     ```css
     background-image: repeating-linear-gradient(
       90deg,
       rgba(255, 255, 255, 0.025) 0px,
       rgba(255, 255, 255, 0.025) 1px,
       transparent 1px,
       transparent 48px
     );
     ```
3. **Top Sticky Header**:
   - Slim bar (`56px`), translucent `#161618/85` with `backdrop-blur-md` and `1px solid #29292e` bottom rule.
   - Wordmark highlights one key token in `#ceff00` (e.g., `fresh` in `#ececee` + `cast` in `#ceff00`).

---

## 5. Component Patterns

### Buttons
- **Primary CTA**: `bg-[#ceff00] text-[#161618] font-semibold rounded-[8px] px-5 py-2.5 hover:bg-[#d9ff33]` — crisp rectangular/slightly rounded (`8px`) or pill (`9999px`) with zero glow shadow.
- **Secondary CTA**: `bg-[#1d1d20] text-[#ececee] border border-[#29292e] rounded-[8px] px-5 py-2.5 hover:bg-[#232327] hover:border-[#383840]`.

### Cards & Tables
- **Standard Card**: `bg-[#1d1d20] border border-[#29292e] rounded-[12px] p-6`. Hover gently lifts border to `#383840` or accent `#ceff00/40`.
- **Featured / Highlighted Card**: `border-[#ceff00]/60 bg-[#1d1d20]` with a `#ceff00` eyebrow badge (`text-[#161618] bg-[#ceff00]`).
- **Comparison Tables**: Full-width hairline-ruled tables (`border-b border-[#29292e]`), uppercase `Geist Mono` headers (`text-[#82828b]`), highlighted product column tinted `bg-[#ceff00]/[0.04]` with `#ceff00` column header.

### Badges & Interactive Controls
- **Announcement / Eyebrow Pill**: `rounded-full border border-[#29292e] bg-[#1d1d20] px-3 py-1 text-xs font-mono text-[#a0a0a8]` with a `6px` `#ceff00` or `#22c55e` status dot.
- **Range Sliders (ROI Calculators)**: Track `#26262a`, thumb `#ceff00` with `#161618` inner ring.
- **Segmented Tabs / Lens Switcher**: Container `bg-[#1d1d20] border border-[#29292e] p-1 rounded-[8px]`; active tab `bg-[#ceff00] text-[#161618] font-semibold`; inactive `text-[#a0a0a8] hover:text-[#ececee]`.

---

## 6. Guardrails (DO / DON'T)

### DO
- Keep `#ceff00` scarce so it acts as a visual laser pointer to the 1–2 most important actions per viewport.
- Use `Geist Mono` + `tabular-nums` for every metric, table header, formula, and index label.
- Rely on `1px solid #29292e` hairlines and surface contrast (`#161618` vs `#1d1d20` vs `#232327`) for depth.

### DON'T
- **No AI Slop Gradients**: Never use purple-to-cyan gradients, glowing neon box-shadows (`shadow-[#ceff00]/50`), or glassmorphism blobs.
- **No Pure Black (`#000000`) or Pure White (`#ffffff`) Walls**: Stick strictly to `#161618` canvas and `#ececee` ink for refined contrast.
- **No Cluttered Badges**: Keep at most 1–2 micro-badges per card so information stays scannable for busy investors and enterprise buyers.
