# Multi-stage single-container build for LingQun (灵群) — Node.js 24 + SQLite + Realtime WS
FROM node:24-alpine AS builder
ARG NPM_REGISTRY=https://registry.npmmirror.com
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm config set registry "${NPM_REGISTRY}" && npm install --no-audit --no-fund
COPY . .
RUN npm run build:web && npm run check && node scripts/build-server.mjs && node scripts/build-pwa.mjs

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV LINGQUN_DATABASE=/app/data/lingqun.sqlite
ENV LINGQUN_ALLOW_LOCAL_BRIDGES=1

COPY package.json ./
COPY --from=builder /app/node_modules/ws ./node_modules/ws
COPY --from=builder /app/node_modules/@block65 ./node_modules/@block65
COPY --from=builder /app/server ./server
COPY --from=builder /app/dist/server ./dist/server
COPY --from=builder /app/public ./public
COPY --from=builder /app/migrations ./migrations

RUN mkdir -p /app/data
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["node", "server/start.mjs"]
