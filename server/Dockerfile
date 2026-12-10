# syntax=docker/dockerfile:1

# ---------- build stage: install deps + compile TypeScript ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY server/package*.json ./

# better-sqlite3 ships prebuilt binaries for common platforms; prebuild-install
# fetches them from GitHub on first install. On an unusual architecture with no
# prebuild, fall back to the official Debian source and compile locally.
RUN --mount=type=cache,target=/root/.npm \
    npm ci || \
    (set -e; \
     apt-get update && apt-get install -y --no-install-recommends \
       python3 make g++ ca-certificates \
     && rm -rf /var/lib/apt/lists/*; \
     npm ci --build-from-source)

COPY server/tsconfig.json ./
COPY server/src ./src
RUN npm run build && npm prune --omit=dev

# ---------- runtime stage ----------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# db.ts resolves DATA_DIR from dist/../data -> /app/data. This is the single
# mount point for both the SQLite file and uploads (see routes/uploads.ts).
RUN mkdir -p /app/data/uploads

EXPOSE 8787
CMD ["node", "dist/index.js"]
