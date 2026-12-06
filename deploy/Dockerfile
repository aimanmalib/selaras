# Selaras web: dashboard + demo shop (Fastify + Eta). Built on Depot by deploy/deploy.sh.
# Stage 1 compiles TypeScript; stage 2 carries only runtime dependencies and the files the server reads.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
# AV_SDK=1 (deploy.sh, when the host has an Agent Vault key) adds the vault SDK for live try-it runs. It goes in its
# own folder so the locked app tree is untouched, and is linked where import('@agentvault/playwright') looks.
ARG AV_SDK=0
ARG AV_SDK_URL=https://app.agentvault.io/sdk/agentvault-playwright.tgz
ARG AV_SDK_SHA256=
COPY scripts/av-muat.mjs ./scripts/av-muat.mjs
RUN if [ "$AV_SDK" = 1 ]; then \
      mkdir -p /opt/av && cd /opt/av && echo '{"private":true}' > package.json && \
      node /app/scripts/av-muat.mjs "$AV_SDK_URL" /opt/av/av.tgz "$AV_SDK_SHA256" && \
      npm install --omit=dev --ignore-scripts --no-audit --no-fund ./av.tgz && rm av.tgz && npm cache clean --force && \
      mkdir -p /app/node_modules/@agentvault && ln -s /opt/av/node_modules/@agentvault/playwright /app/node_modules/@agentvault/playwright && \
      cd /app && node -e "import('@agentvault/playwright').then((m) => { if (typeof m.tokensForUrl !== 'function') process.exit(1); console.log('sdk ok'); })"; \
    fi
COPY --from=build /app/dist ./dist
COPY src/web/paparan ./src/web/paparan
COPY public ./public
COPY config ./config
COPY locales ./locales
# /bukti marks a row "Recorded" only when its proof file exists, so the proof folder ships with the server.
COPY docs/proof ./docs/proof
# state/contoh is a bind mount from the host; create the folder so the image also runs without it.
RUN mkdir -p state/contoh && chown -R node:node state
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/cli.js", "serve"]
