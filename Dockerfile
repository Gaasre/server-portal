# syntax=docker/dockerfile:1
ARG BUN_VERSION=1.4.4

# 1. Install the workspace from the lockfile, on the build machine's own platform.
FROM --platform=$BUILDPLATFORM oven/bun:${BUN_VERSION} AS deps
WORKDIR /src
COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/contract/package.json packages/contract/
COPY packages/ui/package.json packages/ui/
RUN bun install --frozen-lockfile --ignore-scripts

# 2. Build the web app, then 3. bundle the server into plain JavaScript files.
FROM deps AS build
COPY . .
RUN bun run --filter '@server-portal/web' build \
 && bun run --filter '@server-portal/server' build \
 && mkdir -p /empty

# 4. Run on Bun's distroless image: no shell, no package manager, user 1000.
FROM oven/bun:${BUN_VERSION}-distroless
WORKDIR /app
COPY --from=build /src/apps/server/dist ./dist
COPY --from=build /src/apps/server/drizzle ./drizzle
COPY --from=build /src/apps/web/dist ./public
COPY --from=build --chown=1000:1000 /empty /data
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
USER 1000:1000
EXPOSE 8080
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["bun", "/app/dist/healthcheck.js"]
CMD ["/app/dist/main.js"]
