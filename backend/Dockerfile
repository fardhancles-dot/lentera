# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────
# Lentera API — image produksi.
# Build dari folder backend/:
#   docker build -t lentera-api backend
#   docker run --rm -p 3001:3001 --env-file .env lentera-api
# ─────────────────────────────────────────────────────────────

# 1. Dependency lengkap (termasuk devDependencies untuk compile TypeScript).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# 2. Compile TypeScript ke dist/.
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json ./
COPY src ./src
RUN npm run build

# 3. Runtime minimal: hanya dependency produksi + hasil build.
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# tini menangani sinyal agar graceful shutdown di server.ts berjalan.
RUN apk add --no-cache tini

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

# Aplikasi tidak menulis ke disk; jalankan sebagai user non-root.
USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/server.js"]
