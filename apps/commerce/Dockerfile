FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@10 --activate
WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/pricing/package.json packages/pricing/
COPY packages/integrations/package.json packages/integrations/
COPY apps/commerce/package.json apps/commerce/

RUN pnpm install --frozen-lockfile --filter @ascent/commerce... --ignore-scripts

COPY packages/pricing packages/pricing
COPY packages/integrations packages/integrations
COPY infrastructure/database infrastructure/database
COPY apps/commerce apps/commerce

WORKDIR /app/apps/commerce
RUN pnpm run build

EXPOSE 9000
CMD ["pnpm", "run", "start"]
