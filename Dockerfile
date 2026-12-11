# syntax=docker/dockerfile:1
# Image unique : application + migrations + données de démo.
#   docker run IMAGE            → applique les migrations puis démarre (défaut)
#   docker run IMAGE migrate    → applique uniquement les migrations
#   docker run IMAGE seed --force → charge les données de démo (VIDE la base)
#
# Réseau d'entreprise avec proxy HTTPS (erreur « unable to get local issuer
# certificate ») : fournir le certificat racine de l'entreprise au build.
# Il n'est utilisé que pendant le build et n'est pas copié dans l'image :
#   docker build --secret id=corp_ca,src=./ca-entreprise.pem -t IMAGE .
#
# Toujours indiquer la version du code, pour pouvoir vérifier ce qui tourne :
#   docker build --build-arg APP_VERSION=$(git rev-parse --short HEAD) -t IMAGE .

ARG NODE_IMAGE=node:22-alpine

FROM ${NODE_IMAGE} AS base
# Alpine embarque déjà libssl3 (requis par Prisma) : aucun paquet système à installer.
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1 \
    npm_config_fetch_retries=5 \
    npm_config_fetch_retry_mintimeout=20000 \
    npm_config_fetch_retry_maxtimeout=120000

# --- Dépendances ---
FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
# Caches npm et Prisma partagés avec l'étape finale : rien n'y est retéléchargé.
RUN --mount=type=secret,id=corp_ca \
    --mount=type=cache,target=/root/.npm,sharing=locked \
    --mount=type=cache,target=/root/.cache/prisma,sharing=locked \
    if [ -s /run/secrets/corp_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/corp_ca; fi \
    && npm ci

# --- Build ---
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm run build:seed

# --- Image finale ---
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000
# CLI Prisma (version identique à package.json) pour les migrations.
# Installée depuis les caches remplis par « npm ci » (réseau seulement si absent).
COPY --from=deps /app/package.json /tmp/deps-done.json
RUN --mount=type=secret,id=corp_ca \
    --mount=type=cache,target=/root/.npm,sharing=locked \
    --mount=type=cache,target=/root/.cache/prisma,sharing=locked \
    if [ -s /run/secrets/corp_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/corp_ca; fi \
    && npm install -g --prefer-offline prisma@6.19.3 \
    && rm /tmp/deps-done.json
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/dist/seed.js ./seed.js
COPY --chmod=755 docker-entrypoint.sh ./
# Seul répertoire où l'application écrit (monté en emptyDir sous Kubernetes)
RUN mkdir -p .next/cache && chown node:node .next/cache
# Version du code embarquée dans l'image, renvoyée par /api/health :
#   docker build --build-arg APP_VERSION=$(git rev-parse --short HEAD) ...
# (déclarée en dernier pour ne pas invalider le cache des étapes précédentes)
ARG APP_VERSION=inconnue
ENV APP_VERSION=$APP_VERSION
LABEL org.opencontainers.image.revision=$APP_VERSION
USER 1000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health?live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["start"]
