FROM node:24.22.1-alpine AS base
WORKDIR /app

FROM base AS workspace
RUN npm install -g --allow-scripts=pnpm pnpm@12.16.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

FROM workspace AS builder
RUN pnpm install --frozen-lockfile --runtime-on-fail=ignore

COPY apps/api/ ./apps/api/
COPY apps/web/ ./apps/web/

RUN pnpm build

FROM workspace AS production-deps
RUN pnpm install --prod --frozen-lockfile --runtime-on-fail=ignore --filter @cloud-computing/api

FROM base AS runner

ENV NODE_ENV=production
ENV PORT=3000

# Keep both directories so pnpm's workspace symlinks resolve at runtime.
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=production-deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=production-deps /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/web/dist ./apps/web/dist

WORKDIR /app/apps/api

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]
