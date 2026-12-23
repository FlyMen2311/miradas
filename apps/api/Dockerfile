# syntax=docker/dockerfile:1
# Built from the repository root: docker build -f apps/api/Dockerfile .

FROM node:26.15.1-alpine3.25 AS build
RUN npm install --global --no-fund --no-audit pnpm@12.30.1
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @miradas/api
COPY apps/api apps/api
RUN pnpm --filter @miradas/api build \
 && pnpm deploy --filter @miradas/api --prod --legacy /out

# Apart, so that a change of code does not download them again.
FROM node:26.15.1-alpine3.25 AS models
COPY apps/api/scripts/fetch-models.mts ./
RUN node fetch-models.mts /models

FROM node:26.15.1-alpine3.25 AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3100
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist
# The migrations, applied before listening.
COPY --from=build /repo/apps/api/drizzle ./drizzle
# What checks the photos, without sending them anywhere.
COPY --from=models /models ./models
# The image's unprivileged user; the files stay owned by root, so the process cannot change them.
USER node
EXPOSE 3100
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/v1/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
