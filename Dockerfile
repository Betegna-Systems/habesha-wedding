# syntax=docker/dockerfile:1.7
# One image runs the web app; the same image runs migrations (and the worker from M2).

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# public/ may not exist in a fresh clone (git does not keep empty folders)
RUN mkdir -p public && pnpm build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN groupadd --system app && useradd --system --gid app app
# Standalone server + static assets
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
# Migrations: SQL files, the runner script and its packages, in their own folder so ESM
# resolution finds them (run with working_dir /app/migrate; see infra/docker-compose.yml).
COPY --from=build --chown=app:app /app/drizzle ./migrate/drizzle
COPY --from=build --chown=app:app /app/scripts ./migrate/scripts
COPY --from=deps --chown=app:app /app/node_modules ./migrate/node_modules
# Photo storage (the "media" volume mounts here and inherits this ownership).
RUN mkdir -p /app/storage && chown app:app /app/storage
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
