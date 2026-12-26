# syntax=docker/dockerfile:1
# HomeLedger admin console (Next.js, standalone output). Build:
#   docker build -t homeledger-admin --build-arg SERVER_API_URL=http://server:4000 .
# Run:
#   docker run -p 3002:3002 homeledger-admin
#
# The /api proxy target (SERVER_API_URL) and NEXT_PUBLIC_* values are baked in by `next build`, so pass them as
# build args. SERVER_API_URL is also set at runtime for server-side fetches; override it with -e if needed.

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
RUN npm install -g npm@11 --no-audit --no-fund
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_UPDATE_NOTIFIER=false

# ---- deps ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# ---- build ----
FROM base AS build
ARG SERVER_API_URL=http://localhost:4000
ARG NEXT_PUBLIC_TENANT_APP_URL=http://localhost:3000
ARG NEXT_PUBLIC_OWNER_APP_URL=http://localhost:3001
# Short git commit shown in version info (the code reads VERCEL_GIT_COMMIT_SHA, which Vercel sets itself).
ARG GIT_COMMIT=
ENV SERVER_API_URL=$SERVER_API_URL \
    NEXT_PUBLIC_TENANT_APP_URL=$NEXT_PUBLIC_TENANT_APP_URL \
    NEXT_PUBLIC_OWNER_APP_URL=$NEXT_PUBLIC_OWNER_APP_URL \
    VERCEL_GIT_COMMIT_SHA=$GIT_COMMIT \
    NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- runtime ----
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
WORKDIR /app
ARG SERVER_API_URL=http://localhost:4000
ARG GIT_COMMIT=
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3002 \
    HOSTNAME=0.0.0.0 \
    SERVER_API_URL=$SERVER_API_URL \
    VERCEL_GIT_COMMIT_SHA=$GIT_COMMIT
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
