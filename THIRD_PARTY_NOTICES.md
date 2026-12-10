# Third-party notices

This file records the licenses of third-party material bundled in this repository. The project source itself is MIT (see `LICENSE`).

## Runtime dependencies

| Package | License | Notes |
|---|---|---|
| `react`, `react-dom` | MIT | |
| `@phosphor-icons/react` | MIT | Icons; only imported via `client/src/components/icons.ts` |
| `gsap` | Standard "no charge" license for standard use | See https://gsap.com/licensing/ |
| `qrcode` | MIT | |
| `express`, `cors`, `dotenv` | MIT | |
| `better-sqlite3` | MIT | Native SQLite binding |
| `bcryptjs` | MIT | |
| `jsonwebtoken` | MIT | |
| `multer` | MIT | |

## Fonts — SIL Open Font License 1.1

Bricolage Grotesque, Instrument Sans, DM Sans, DM Mono. Distributed as self-hosted `@fontsource` packages and as stand-alone subsets under `client/public/fonts/`. License text: https://openfontlicense.org/open-font-license-official-text/

## Visual assets

- 12 artworks in `client/public/images/` — Cleveland Museum of Art Open Access, **CC0**. Sources and artists recorded in `client/ASSETS.md`.
- 6 generated demo photos in `client/public/images/` — supplied by the upstream `infinite-canvas-moodboard` reference template. Decorative sample content, distributed under this project's MIT license.
- `client/public/favicon.svg` and brand SVGs — hand-written for this project, MIT.

## Design reference

Visual language derives from two third-party reference template specs (`infinite-canvas-moodboard` and `social-media-content-calendar`). Those specs were used as design guidance only; the code here is an independent implementation.
