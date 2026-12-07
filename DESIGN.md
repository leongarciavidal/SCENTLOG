# SCENTLOG design system

Dark by default, light as an option, one identity. Calm, legible and editorial: warm charcoal surfaces, a single brass accent, generous spacing, thin separators instead of boxes, and the fragrances (photo or tinted label) as the visual focus.

## Themes

All colours are semantic tokens in `src/app/globals.css`. Components only use the utilities (`bg-canvas`, `text-fg-muted`, `border-line`…), so both themes come from the same markup.

| Token                          | Dark (default)                    | Light                             | Use                                                   |
| ------------------------------ | --------------------------------- | --------------------------------- | ----------------------------------------------------- |
| `canvas`                       | `#141312`                         | `#f6f5f2`                         | page                                                  |
| `surface`                      | `#1c1b19`                         | `#ffffff`                         | panels, bands, menus, inputs                          |
| `elevated`                     | `#252421`                         | `#eeece7`                         | hovered rows, active segment                          |
| `line` / `line-strong`         | `#2f2d2a` / `#4b4844`             | `#e4e1db` / `#bdb8af`             | separators / control borders                          |
| `rule`                         | `#3a3834`                         | `#d9d5ce`                         | section dividers                                      |
| `fg` / `fg-muted` / `fg-faint` | `#ecebe7` / `#b8b4ad` / `#918c84` | `#1d1c1a` / `#4e4a44` / `#6a655d` | text (all WCAG AA)                                    |
| `accent`                       | `#d2ab6c`                         | `#8a621f`                         | brass: primary actions, active states, ratings, focus |
| `danger`                       | `#e5806f`                         | `#b23a2b`                         | errors, destructive actions                           |

The light theme is designed, not inverted: white surfaces on an off-white page, softer borders and a deeper brass that keeps contrast on light backgrounds.

### How the theme is chosen

- `data-theme="light"` on `<html>` switches to light; without it the site is dark.
- The choice lives in `localStorage` (`scentlog-theme`), so it persists across visits and pages, for visitors and members alike. No database involved.
- `src/features/theme/theme.ts` holds a 1-line script injected in `<head>` that applies a saved light theme before the first paint: no flash. `<html>` has `suppressHydrationWarning` for that one attribute.
- `ThemeToggleButton` (sun/moon, in the header) and `ThemeSwitch` (Dark · Light, in the account menu and in Settings → Appearance) read the theme with `useSyncExternalStore`, so hydration never mismatches and other tabs stay in sync.

### Fragrance placeholders

Without a licensed photo, a fragrance shows a label tinted by its olfactive family: `familyTint()` in `src/features/lists/tones.ts` mixes the family hue into the active theme's surface with `color-mix`, so the same family reads the same in both themes. List covers, journal covers and profile banners use the same tints. Share images (OG) use a fixed dark version (`listTone`).

## Type

**Inter** (SIL OFL), one variable family with optical sizing, loaded through `next/font` (self-hosted, no runtime request to Google). Hierarchy comes from size, weight and spacing:

| Token            | Size       | Weight | Notes                                           |
| ---------------- | ---------- | ------ | ----------------------------------------------- |
| `text-display`   | 40 → 72 px | 650    | homepage and index headlines, tracking −0.035em |
| `text-h1`        | 32 → 46 px | 650    | page titles                                     |
| `text-h2`        | 22 → 28 px | 600    | section titles                                  |
| `text-h3`        | 18 px      | 600    | sub-sections, card titles                       |
| `text-body`      | 16 px      | 400    | line height 1.65; reviews 1.7                   |
| `text-secondary` | 14 px      | —      | secondary text                                  |
| `text-meta`      | 12 px      | —      | metadata                                        |

Helpers: `.eyebrow` (small uppercase label), `.section-title`, `.rule-title` (heading row on a divider), `.numeral` (tabular figures), `.folio` (metadata), `.link-underline`, `.band` (section on `surface`), `.fade-in`.

## Shape and motion

- Radii: 4 / 6 / 10 / 12 px. Pills only for chips (accords) and round avatars.
- Separators and spacing structure the page; panels only where they group a form or a menu.
- Buttons: `primary` brass, `secondary` surface with a border, `ghost`.
- Inputs: surface background, accent border and soft ring on focus.

## Motion

Motion makes the archive feel handled, like turning a bottle under a lamp. It never decorates. Everything lives in `src/app/globals.css` (tokens + classes) and one tiny client listener, `src/features/motion/MotionRuntime.tsx`. No animation library.

| Token                | Value                            | Use                                   |
| -------------------- | -------------------------------- | ------------------------------------- |
| `--duration-instant` | 120 ms                           | button press                          |
| `--duration-state`   | 220 ms                           | hover, colour, menus, status messages |
| `--duration-enter`   | 560 ms                           | entrances, artwork tilt return        |
| `--duration-ambient` | 900 ms                           | rating bars                           |
| `--ease-out-soft`    | standard out curve               | state changes                         |
| `--ease-glide`       | `cubic-bezier(0.16,1,0.3,1)`     | entrances, morphs                     |
| `--ease-spring`      | `cubic-bezier(0.34,1.45,0.64,1)` | small "alive" moments (heart, icons)  |
| `--rise` / `--lift`  | 14 px / 6 px                     | entrance distance / hover elevation   |

Effects:

- **Specimen** (`.specimen` + `data-tilt`, on every fragrance artwork except list thumbnails): on hover it lifts, tilts a few degrees towards the cursor, a soft light follows the pointer, the name drifts slightly against the frame (parallax) and a brass hairline draws under the house name. The homepage hero uses a stronger tilt.
- **Morph**: the artwork of a card becomes the fragrance page's hero during navigation (React `<ViewTransition name>`). Only where each fragrance appears once on the page (`morph` prop); other page changes crossfade. The active profile tab's brass bar glides between tabs the same way.
- **Vapour** (`data-glow` + `.vapour`): a brass halo drifts behind the homepage hero after the cursor.
- **Entrances**: `.rise` (on load, staggered with `--i`) for the hero and profile counters; `.reveal` (scroll-driven, CSS `animation-timeline: view()`) for sections, cards, notes and reviews. Browsers without scroll-driven animations simply show the content.
- **Feedback**: `.press` on all buttons, heart pop + ring and a counter tick on likes, menus drop in (`.menu-pop`), rating bars grow (`.grow-bar`), nav links grow an underline, status/error messages rise in, submit buttons show a spinner, the theme spreads from the switch in a circle, the profile banner scrolls slower than the page and the profile photo lifts on hover.

Rules: only `transform`, `opacity` (plus one clip-path on the theme snapshot) are animated: no layout shift. Cursor effects run only with a fine pointer and hover; touch screens get no tilt, light or halo. `prefers-reduced-motion` switches every animation, transition, scroll effect and view transition off. Data shown in motion (counts, ratings) is always the real value.
