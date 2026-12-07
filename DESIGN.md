# SCENTLOG — "Le Cahier" design system

The identity of a perfumer's notebook turned into an editorial archive: bone paper, warm ink, a single oxblood accent (sealing wax), hairline rules, square corners and no shadows. Typography carries the brand.

Everything lives in `src/app/globals.css` (`@theme` tokens + a few component classes). Components use the semantic utilities, never raw hex values. The only fixed hex values are in places that cannot read CSS variables: the OG image routes, `global-error.tsx` and the paper tints in `src/features/lists/tones.ts`.

## Palette

| Token                          | Value                             | Use                                              |
| ------------------------------ | --------------------------------- | ------------------------------------------------ |
| `canvas`                       | `#efe8da`                         | page (bone paper, with a 1 KB static grain)      |
| `surface` / `elevated`         | `#e7dfcd` / `#ddd3be`             | sheets, hovered rows                             |
| `line` / `line-strong`         | `#d2c6ae` / `#8f826b`             | hairlines / control borders                      |
| `rule`                         | `#1b1712`                         | ink rules: section dividers, header              |
| `fg` / `fg-muted` / `fg-faint` | `#1b1712` / `#4a4236` / `#625849` | ink; all pass WCAG AA on canvas                  |
| `accent`                       | `#7a1d2a`                         | oxblood: ratings, active states, focus, emphasis |
| `moss`                         | `#4c5a2b`                         | small secondary marks only                       |
| `danger`                       | `#a3301e`                         | errors and destructive actions                   |

`.inverse` flips the same tokens to an ink section (footer, community reviews band) without touching component code.

Fragrances without a licensed photo get a **specimen label** printed on a paper tint per olfactive family (`listTone()` in `tones.ts`): amber, gourmand, leather, floral, chypre, citrus, green, aromatic, woody.

## Type

- **Bodoni Moda** (SIL OFL, variable weight + optical size, roman and italic) — every editorial element: titles, fragrance names, numbers, quotes, notes, review text. Italic is the house voice (section titles, emphasis, labels).
- **Archivo** (SIL OFL, variable weight + width) — interface. Condensed (`font-stretch` 72–75 %) and uppercase for labels, nav, buttons and metadata.

Both load through `next/font/google`: self-hosted at build time, no request to Google at runtime.

Scale: `text-display` (clamp 3 → 7.75rem), `text-h1`, `text-h2`, `text-h3`, `text-body`, `text-secondary`, `text-meta`.

Component classes: `.eyebrow` (condensed caps label), `.section-title` (italic Bodoni chapter title), `.rule-title` (ink rule with a title on it), `.numeral` (Bodoni lining tabular figures), `.folio` (condensed metadata), `.link-underline`, `.font-condensed`, `.fade-in`.

## Shape and motion

- Radii are 0 (tokens). Only avatars and dots are round.
- No drop shadows; popovers use a flat offset ink shadow.
- Buttons: `primary` solid ink → oxblood on hover; `secondary` ink outline that fills; `ghost`.
- Inputs: hairline box or underline, accent underline on focus.
- Motion is colour/opacity only (180 ms) plus a 3 % image scale on hover; everything is disabled under `prefers-reduced-motion`.

## Gotcha

Bodoni Moda has a very tall ascent: the inline box of a big headline overflows upwards and can capture clicks on a link placed just above it. Give such links `relative z-10` (see the brand link on the fragrance page).
