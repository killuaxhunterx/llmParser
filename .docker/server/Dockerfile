# ──────────────────────────────────────────────
# Stage 1 — builder
# ──────────────────────────────────────────────
FROM node:24-alpine AS builder

WORKDIR /app

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV CI=true
RUN corepack enable

# Lockfile + manifest first, so `pnpm install` is cached across source-only changes.
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY tsconfig.json ./
COPY src/ src/
RUN pnpm build

# Strip devDependencies in place — node_modules is copied to the runtime stage
# as-is, so the image carries no TypeScript/jest/nodemon tree.
RUN pnpm prune --prod

# ──────────────────────────────────────────────
# Stage 2 — production
# ──────────────────────────────────────────────
FROM node:24-alpine AS production

RUN apk add --no-cache dumb-init

RUN addgroup -g 1001 appgroup && \
    adduser -u 1001 -G appgroup -s /bin/sh -D appuser

WORKDIR /app

COPY --from=builder --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appgroup /app/dist ./dist
COPY --from=builder --chown=appuser:appgroup /app/package.json ./package.json

USER appuser

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

# /health is the one unauthenticated route (src/app.ts) and it round-trips the
# database, so a passing check means "app up AND DATABASE_URL reachable".
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" || exit 1

# No migration step: this schema is applied out-of-band, not by the container.
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
