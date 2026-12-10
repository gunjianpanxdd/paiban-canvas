# Assets

All visual assets come from the reference template specs and open-access sources. No generated icons, no new palette, no external fonts/CDN at runtime. Third-license details: `THIRD_PARTY_NOTICES.md` at repo root.

## Images — `public/images/` (18)

### Template-supplied generated images (6)

These came with the reference template (`infinite-canvas-moodboard`) as the fictional "Samphire Point Hotel" demo set. They ship under this project's MIT license as decorative sample content — not product functionality. Replace freely.

| File | Alt text |
|---|---|
| `marsh.webp` | A salt marsh at dawn with winding blue channels through green samphire flats under an orange sky. |
| `lobby.webp` | A hotel lobby with limewashed walls, a shell terrazzo floor and a marigold upholstered bench in morning sun. |
| `room.webp` | A guest room with an indigo headboard, rumpled white linen and a tall window onto the marsh. |
| `linen.webp` | Folded washed linen in indigo and marigold, seen from above on a green table. |
| `bar.webp` | A small bar at dusk with a zinc counter, green glazed tile and amber glass pendant lights. |
| `jacket.webp` | An indigo cotton chore jacket with brass buttons hanging from a wooden peg on a limewashed wall. |

### Cleveland Museum of Art Open Access — CC0

| File | Source | Artist |
|---|---|---|
| `low-tide-pourville.jpg` | https://clevelandart.org/art/1947.196 | Claude Monet |
| `small-waves.jpg` | https://clevelandart.org/art/1988.23.2.20 | Kamisaka Sekka |
| `tea-bowl.jpg` | https://clevelandart.org/art/1983.158 | Unknown maker, Japan, Momoyama period |
| `nocturne.jpg` | https://clevelandart.org/art/1941.89 | James McNeill Whistler |
| `marbled-bowl.jpg` | https://clevelandart.org/art/2012.449 | Unknown maker, China, Northern Song dynasty |
| `rising-waves.jpg` | https://clevelandart.org/art/1988.23.1.7 | Kamisaka Sekka |
| `shellfish-susaki.jpg` | https://clevelandart.org/art/1985.315 | Utagawa Hiroshige |
| `feathered-panel.jpg` | https://clevelandart.org/art/2002.93 | Unknown maker, Peru, Far South Coast |
| `shawl-border.jpg` | https://clevelandart.org/art/1934.199 | Unknown maker, Kashmir |
| `prestige-robe.jpg` | https://clevelandart.org/art/2013.6 | Unknown maker, Nigeria |
| `robe-bukhara.jpg` | https://clevelandart.org/art/2009.267 | Unknown maker, Bukhara, Uzbekistan |
| `leaf-loom.jpg` | https://clevelandart.org/art/1935.113 | Unknown maker, Alsace, France |

License: CC0 / Open Access. Attribution recorded here for provenance.

## Icons

`@phosphor-icons/react` (MIT), single exit `client/src/components/icons.ts`. No generated icons. (Earlier revisions of this file incorrectly listed `lucide-react` — that was the upstream template's icon library, not this project's.)

## Fonts

Self-hosted via Fontsource, OFL-1.1: `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/instrument-sans`, `@fontsource/dm-mono`.

`public/fonts/` holds stand-alone subsets used by `workspace.css` — Bricolage Grotesque 600/700/800 and DM Sans 400/500/600/700. All upstream fonts are OFL-1.1. See `THIRD_PARTY_NOTICES.md`.

## Brand mark

`public/favicon.svg` — hand-written SVG (rotated paper + vermilion dot), derived from the canvas template favicon.
