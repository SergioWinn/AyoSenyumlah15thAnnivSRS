# Design — Ayo Senyumlah 15th Anniversary

A locked design system for this app. Every page redesign reads this file before emitting code. Extend this file when the system needs to grow; do not regenerate it per page.

## Genre

Modern-minimal, data-first, and premium without decorative excess.

## Macrostructure family

- Marketing pages: none in the current product. If introduced, use Marquee Hero with a restrained brand-led header.
- App pages: Workbench. The public schedule uses a filter rail plus grouped schedule ledger; admin uses a denser operational ledger.
- Content pages: Long Document, typography only.

## Theme

Blue sets the canvas and event header. Gold marks primary actions and selections. Light and dark themes share semantic roles with separate contrast pairs. The ticket filters and CAT labels retain visible text in both themes.

## Typography

- Display: Bricolage Grotesque Variable, weight 620–680, normal style.
- Body: Aptos / Segoe UI, weight 400–650. On phones it falls back to the platform UI sans (San Francisco, Roboto), never straight to Arial.
- Field labels: `--text-xs` (0.78rem), weight 650, uppercase, tracking 0.04em. Secondary lines and metadata: `--text-sm` (0.875rem). Nothing smaller.
- Live counts and clocks use tabular numerals. Headings balance; paragraphs wrap `pretty`.
- Mono: Cascadia Mono, only for machine values and code.
- Display tracking: -0.035em.
- Type scale anchor: `--text-display: clamp(2.35rem, 6vw, 4.7rem)`.

## Spacing

Use the named four-point-derived scale in `tokens.css`. Pages use tokens, never one-off spacing values where a semantic token exists.

## Motion

- Easings: `--ease-out`, `--ease-in`, and `--ease-in-out` from `tokens.css`.
- Reveal pattern: short opacity plus translate only for dialogs.
- Reduced-motion fallback: effectively instant, opacity-only.

## Microinteractions stance

- Silent success; no celebratory effects.
- One hover signal per control. Cards do not lift or glow.
- Focus rings appear immediately.
- Destructive actions use an inline confirmation state, not browser dialogs.

## CTA voice

- Primary CTA: solid gold control, direct verb-first copy.
- Secondary CTA: quiet outlined pill.
- Destructive CTA: outlined red treatment, confirmed inline.

## Per-page allowances

- Marketing pages may use Tier-A CSS art or Tier-B SVG.
- App pages must not use enrichment; function carries the page.
- Content pages use typography only.

## What pages MUST share

- SRS logo and Ayo Senyumlah wordmark.
- Gold for actions and selected states, blue for focus, and distinct colors for success and errors.
- Display and body font roles.
- Button shape and padding rhythm.
- Vertical heading rhythm with no hanging eyebrow labels.
- Light/dark semantic token mapping.

## What pages MAY differ on

- Density: public schedule is scan-friendly; admin is operational and compact.
- Workbench arrangement and component archetypes.
- Mobile stacking order.

## Tokens

Both palettes are defined in [tokens.css](tokens.css). Use the shared tokens for canvas, surfaces, text, action colors and focus indicators.
