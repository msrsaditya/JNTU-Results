# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS builder

# better-sqlite3 may invoke node-gyp during npm ci; give it Python and a C/C++ toolchain.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/web

COPY web/package.json web/package-lock.json ./
RUN npm ci

COPY web/ ./
COPY Results.db /app/Results.db

RUN test "$(head -c 15 /app/Results.db)" = "SQLite format 3" \
    || (echo "Results.db is a Git LFS pointer, not a SQLite database. Fetch it with: git lfs pull" >&2 && exit 1)

RUN npm run build \
    && npm prune --omit=dev \
    && rm -rf .next/cache

FROM node:22-bookworm-slim AS runner

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    RESULTS_DB_PATH=/app/Results.db

WORKDIR /app/web

COPY --from=builder --chown=node:node /app/web ./
COPY --from=builder --chown=node:node /app/Results.db /app/Results.db

USER node

EXPOSE 3000

CMD ["sh", "-c", "exec node_modules/.bin/next start -H 0.0.0.0 -p ${PORT:-3000}"]
