# syntax=docker/dockerfile:1

# ---------- build stage: produce static SPA bundle ----------
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY client/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY client/ ./
# API_BASE defaults to '' in api.ts, so requests stay on the same origin and
# nginx forwards /api + /uploads. Force-empty here to override any local
# client/.env that points at a dev server.
ENV VITE_API_BASE=
RUN npm run build

# ---------- runtime stage: nginx serves the bundle ----------
FROM nginx:1.27-alpine AS runtime
COPY --from=build /app/dist /usr/share/nginx/html
# nginx config is inlined here so the repo needs no separate nginx/ directory.
RUN cat > /etc/nginx/conf.d/default.conf <<'NGINX_CONF'
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript
               application/xml text/xml image/svg+xml font/woff2;

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }
    location = /index.html {
        add_header Cache-Control "no-store";
    }

    # Same-origin API + uploads -> internal server container.
    location /api/ {
        proxy_pass http://paiban-canvas-server:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
        client_max_body_size 12m;
    }
    location /uploads/ {
        proxy_pass http://paiban-canvas-server:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # SPA fallback: nested routes like /s/:token and /auth serve index.html.
    location / {
        try_files $uri $uri/ /index.html;
    }
}
NGINX_CONF
EXPOSE 80
