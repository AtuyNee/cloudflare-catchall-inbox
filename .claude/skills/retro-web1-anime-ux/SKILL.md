---
name: retro-web1-anime-ux
description: Design Web 1.0 anime community interfaces in the lineage of VNDB, nyaa.si, 4chan, Discuz anime forums (TSDM), and the moe-desktop culture, with flat border play, page margins, stable colors, moe essence, and high-value UX. Use when a UI should feel like a classic anime database, tracker, imageboard, or fansub-era forum while staying fast, dense, responsive, and genuinely usable on desktop and mobile.
---

# Retro Web 1.0 Anime UX

Design like the maintainers of VNDB, nyaa, and the old anime forums:
information first, decoration only where it carries meaning or affection,
every pixel earning its place. The result must be unmistakably an anime
community site of the 2000s — never old Gmail, never a modern SaaS page
in retro costume, never a parody that sacrifices usability.

## What actually defines these sites (learned the hard way)

Three traits separate anime-community Web 1.0 from generic "old web":

1. **Border play.** The visual language is flat borders, layered:
   bordered boxes inside bordered boxes, double rules, dotted and dashed
   dividers, title bars that are flat color strips with a bottom border,
   table cells with full gridlines, fieldset/legend groupings, hr rules
   between posts. Structure is drawn with lines, not shadows.
2. **Page margins.** Almost every such site is a centered container with
   visible page background around it — a tinted, patterned, or plain
   backdrop framing the content column. Full-bleed edge-to-edge app
   chrome reads as Gmail/modern mail, not as a community site. On mobile
   the margin shrinks to a few pixels but the framed-box feeling stays:
   content lives inside an outer border, never flush with the screen.
3. **No emboss.** No beveled buttons, no gradient title bars, no raised
   or inset surfaces, no gloss. Surfaces are flat color; buttons are
   flat with a 1px border (hover inverts or tints); inputs are flat with
   a plain border. Emboss/gradient chrome belongs to old OS and old
   Gmail, not to anime sites.

## Reference anatomy

- **VNDB**: pale background around a bordered content area, compact
  Verdana, boxes with flat title strips, tabbed navigation, dense zebra
  tables, bracketed tags, infobox metadata, small status markers.
- **nyaa.si**: centered container with side margins, white content,
  dense fully-gridded torrent table, category cells, row tint meaning
  state (trusted/remake), flat header bar, tiny text, everything a link.
- **4chan**: beige page (#FFFFEE), maroon text, hr rules, reply boxes
  (#F0E0D6) with a plain 1px border, [bracketed] action links, small
  Arial, name in green bold, subject in red bold. Zero decoration,
  total density.
- **Discuz anime forums (TSDM / 天使动漫)**: centered fixed-width
  container over a page background, stacked bordered modules (.bm) each
  with a flat header strip (.bm_h), forum index tables with gridlines,
  statistics boxes, avatar + user info column, pagination as bordered
  number boxes, footer with links and counters.
- **ACG directory sites (acgbox.link)**: category sections as titled
  boxes, grids of small link cells with favicons, sidebar navigation,
  everything catalogued and bordered.

Borrow structure and vocabulary. Do not copy logos, mascots, or artwork.

## Moe essence

The moe-desktop community (r/MoeDesktop, Rainmeter/Winamp skins, ukagaka
mascots, shimeji) defines the feeling: **maximalist personalization** —
a space crammed with things its owner loves, in 2000s otaku language.
For a working tool, take the essence, not the clutter:

- A small original mascot or emblem drawn in pure CSS/SVG (a cat, a
  star, an envelope with ears) living in the header or a corner box.
  It is a resident, not a logo: give it a name plate or a speech line.
- Widget boxes in the sidebar: clock/calendar, statistics as digit
  counter boxes (moe-counter style), "now" status box. Real data only.
- Star/heart dividers (☆ ★ ♡ ✿) as section separators, used sparingly
  and consistently. Kaomoji only where a human would type one.
- 88x31 badges in the footer, CSS-drawn, linking or labeling honestly.
- One pastel accent (soft pink or sky) used the way these sites use it:
  title strips, hover tints, the mascot's ribbon — stable, never a
  rainbow. Cute comes from proportion and detail, not saturation.
- Title bars like little window/widget headers: flat strip, small bold
  label left, tiny bracketed action right.

If removing the mascot and dividers leaves a site that could be a bank,
there is no moe in it. If the mascot blocks the primary task, there is
too much.

## Color discipline (stable palette)

- Page backdrop, content surface, ink, link, visited, border, title
  strip, one pastel accent, one state accent (new/OTP). Derive tints;
  never a new hue per component, row, or sender.
- Saturation low, surfaces flat. Color means state: link, visited,
  unread/new, selected, danger, success.
- Dark mode is the same site at night (TSDM-style flat charcoal modules,
  pale ink, light blue links, identical borders and margins), not a
  second design. Contrast passes WCAG AA in both modes.

## Typography

- UI: Verdana/Tahoma 12-14px, tight leading; density is a feature.
- Titles: serif with a hairline (Wikipedia) OR small bold sans in a
  title strip (forum module). Pick per element, consistently.
- Monospace for aliases, codes, IDs, counters. No webfonts, ever.

## Layout

- Centered container, max-width, page background visible on desktop;
  small margin + outer border frame on mobile. Never full-bleed chrome.
- Header: banner box with site title, mascot, bracketed nav links;
  below it a flat nav strip or tab row.
- Desktop tool layout: sidebar column of stacked widget boxes (search,
  filters, statistics, mascot/status) + main bordered panel; list and
  detail as bordered modules with title strips; independent scroll
  inside panels is fine, but panels keep their borders and margins.
- Lists: gridded tables in spirit — column header strip, zebra rows,
  hairline gridlines, right-aligned dates, hover tint, selected row.
- Detail: breadcrumb, title, infobox metadata table, body in a bordered
  box, actions as bracketed links.
- Mobile: sidebar widgets collapse above the list or into one box;
  detail full-screen inside the frame with an obvious back link;
  touch targets >= 40px; zero horizontal overflow at 360px.
- Borders 1px solid; double/dotted where hierarchy needs it. Corners
  square or <=3px. No shadows, no glass, no gradients, no emboss.

## High-value UX (nostalgia must not break this)

1. Primary task in one action from the list (read newest, copy OTP).
2. Density with hierarchy: more rows than a card UI, still scannable.
3. Every state designed: skeleton in table rhythm, empty with fix,
   error with retry, unread/read, selected, disabled, dotted
   focus-visible outline (period-correct and visible).
4. Live updates preserve scroll/selection; new items announce, never yank.
5. Defaults favor the user: images shown, sessions persist on opt-in,
   destructive actions confirm naming the item.
6. Keyboard: / search, j/k move, Esc back. No framework/webfont/assets:
   first paint immediate, whole UI a few dozen KB.
7. Honest chrome: real counts, real update times, real counters or none.

## Anti-patterns (instant rejection)

- **Old Gmail**: full-bleed two-pane mail chrome, embossed gradient
  buttons/toolbars, no page margin, no framed boxes. If it could be a
  mail client skin, start over.
- Generic AI: gradient hero, glass, pill chips, colorful avatars,
  big radius, soft shadows, SaaS typography, emoji icons, line icons.
- Wrong-era retro: vaporwave, CRT, Windows 95 chrome, 70s type,
  pixel fonts, marquee/blink.
- Emboss/bevel/gradient surfaces anywhere. Hue-per-item coding.
- Moe as sticker spam: decoration that blocks or slows the task.

## Process

1. Short design plan: palette (light/dark), backdrop + container/margin
   treatment, border system, mascot/widget plan, layout skeleton.
2. Critique against anti-patterns, especially: "could this be Gmail?"
   and "where is the moe?" Both answers must be right.
3. Build; verify 360px + desktop, both modes: margins/frame present,
   no overflow, primary task one action, all states, AA contrast,
   keyboard path.
