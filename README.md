# Paiban Canvas

> Spread out your references. Decide the direction.

Paiban is a **proposal-grade infinite canvas** for independent creatives — designers, brand consultants, illustrators and small studios. Lay out reference images, sticky notes, colour swatches and connector lines on a green cutting-mat canvas, then share one link so your client can understand and comment on the direction without signing up.

**Language:** **English** · [简体中文](./README-ZH.md)


---

## Why it exists

Freelancers lose hours explaining their ideas instead of producing them. Clients see a polished final image but not the thinking behind it, so feedback stays vague ("something feels off") and revisions pile up. Paiban turns the decision-making conversation into the product: the client sees the direction laid out, leaves comments anchored to specific pieces, and the creator tracks `draft → review → final`.

- **Visitor sandbox**: guests can drag the canvas for inspection, but every action stays in memory — the original board is never written to.
- **Share is decoupled from state**: a share link never changes `draft | review | final`.
- **Two surfaces**: the canvas is an immersive green cutting mat; workspace pages use warm paper — both share one design token set.

## Quick start (Docker, ~30 seconds)

```bash
git clone https://github.com/gunjianpanxdd/paiban-canvas.git
cd paiban-canvas
cp server/.env.example server/.env
# edit server/.env: set JWT_SECRET to a long random value (openssl rand -hex 32)
docker compose up -d --build
```

Open <http://localhost:8790>. The first account to register is an admin. Everything runs on one port — nginx serves the SPA and proxies `/api` and `/uploads` to the backend; SQLite and uploads live in a single named volume.


### Local development

```bash
npm run dev                                   # API :8787 + Vite :8788
cd client && npx tsc -b && npx vite build      # frontend check
cd server && npx tsc --noEmit                  # backend check
```

`server/.env` is required in production — the server refuses to start without `JWT_SECRET` when `NODE_ENV=production`.

## What works today

| Area | Status |
|---|---|
| Infinite canvas: drag / zoom / inertia / minimap / shortcuts | Working |
| Pieces: photo / sticky note / colour swatch / connector / emoji / embed | Working |
| Board CRUD, autosave, versioning, three states (`draft`/`review`/`final`) | Working |
| Email + password auth, invite codes (+1 board for both sides) | Working |
| Share links, QR code, password protection, revoke | Working |
| Visitor comments with image attachments; author-side read markers | Working |
| Workspace views: calendar / kanban / media / insights | Working |
| Admin panel; CSV export | Working |

## Architecture

```
client/  Vite 5 + React 18 + TS + Tailwind 3 + GSAP   (port 8788 in dev)
server/  Express 4 + better-sqlite3 + JWT + multer     (port 8787 in dev)
engine/  camera / geometry / items — pure geometry & camera functions
```

- **Two surfaces**: canvas (`/`, green cutting mat) and workspace (`/calendar` etc., warm paper). Tokens in `client/src/styles/tokens.css`, all colours defined in `client/src/styles/tokens.css`.
- **Share is decoupled from board state**: a share link never changes `draft | review | final`.
- **Visitors can drag the canvas in a memory-only sandbox** — the original board is never written to.

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md). In short: read `AGENTS.md` first — it has the directory map and the non-negotiables (Phosphor icons only via `icons.ts`, no `window.confirm`, no raw `<select>`, design tokens in `tokens.css`).

## License

MIT — see `LICENSE`. Fonts are OFL-1.1; see `THIRD_PARTY_NOTICES.md` and `client/ASSETS.md` for asset provenance.

> This project grew out of an "infinite canvas moodboard" template. The product is called **Paiban** (拍板) in Chinese; the repository and package use `paiban-canvas`.
