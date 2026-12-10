# Contributing

Thanks for taking an interest in Paiban. This document covers the practical stuff; read `AGENTS.md` first for the directory map and project conventions.

## Getting set up

Requirements: Node.js 20+ (22 recommended), npm.

```bash
npm install                 # root: no deps, just the dev orchestrator
cd client && npm install
cd ../server && npm install
cp server/.env.example server/.env
# edit server/.env — set JWT_SECRET to a long random value (openssl rand -hex 32)
cd .. && npm run dev        # API on 8787, web on 8788
```

Visit http://localhost:8788. The first registered account can be made an admin by adding its email to `ADMIN_EMAILS` in `server/.env`.

## Before you open a PR

```bash
cd client && npm run typecheck && npm run build
cd ../server && npm run typecheck && npm run build
```

CI runs the same commands. Docker deployments: `docker compose up -d --build`.

## Rules that will get a PR rejected

- **Icons**: use `@phosphor-icons/react` via `client/src/components/icons.ts` only. No other icon library, no generated icons.
- **Styling**: add a token in `client/src/styles/tokens.css` first, then reference it. Don't sprinkle hex values in components.
- **Two surfaces**: the canvas (`/`) uses the green-mat palette; the workspace pages use the warm-paper palette. They must not be mixed. See `client/src/styles/tokens.css`.
- **Modals / dialogs**: use the primitives in `client/src/components/ui.tsx`. Never `window.confirm` or `alert`; use the global `useAsk()`.
- **Dropdowns**: use the `Select` primitive, not a native `<select>`.
- **Board states**: only `draft | review | final`. Sharing must never change state.
- **New boards start empty** (`makeBlankContent()`), never inherit sample content.
- **Backend schema changes** go in `server/src/db.ts` as idempotent migrations — never edit a live SQLite file by hand.

## What needs help

See the README "What works today" table for the current feature set. Contributions that extend it are welcome — keep changes focused and one concern per PR.

Keep changes focused. One concern per PR makes review much easier.
