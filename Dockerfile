# Stage 1: Build React SPA and bundle Express server
FROM node:22-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY . .
RUN npm run build && npm run build:server

# Stage 2: Minimal production runtime as non-root UID/GID 1000:1000
FROM node:22-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    UPLOAD_DIR=/data/uploads \
    SETS_DIR=/data/sets

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi && \
    npm cache clean --force

COPY --from=builder /app/dist ./dist

# Prepare host-mounted upload and saved-set directories owned by 1000:1000
RUN mkdir -p /data/uploads /data/sets && chown -R 1000:1000 /app /data/uploads /data/sets

USER 1000:1000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.mjs"]
