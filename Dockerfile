# UltraCylinder WebGL — Dockerfile (Bun + Elysia + frontend TS)
# Stage 1 : build frontend TS
FROM oven/bun:1.1.34 AS build
WORKDIR /app

# Copie des deps + lockfile pour cache layer
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Source TS
COPY tsconfig.json tsconfig.front.json ./
COPY src ./src
COPY public ./public

# Build frontend (TS → JS)
RUN bun run build:web

# Stage 2 : runtime image (léger)
FROM oven/bun:1.1.34-slim AS runtime
WORKDIR /app

# Dépendances système minimales pour @napi-rs/canvas
USER root
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates fonts-liberation libasound2 libatk-bridge2.0-0 libatk1.0-0 \
    libc6 libcairo2 libcups2 libdbus-1-3 libexpat1 libfontconfig1 libgbm1 \
    libgcc-s1 libglib2.0-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 \
    libstdc++6 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 libxdamage1 \
    libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 libxss1 libxtst6 lsb-release \
    xdg-utils && rm -rf /var/lib/apt/lists/*

# Copie des artefacts
COPY --from=build /app/package.json /app/bun.lock ./
COPY --from=build /app/src ./src
COPY --from=build /app/public ./public
COPY --from=build /app/tsconfig.json /app/tsconfig.front.json ./

# Install prod deps seulement
RUN bun install --frozen-lockfile --production

USER bun
EXPOSE 8123
ENV ULTRA_PORT=8123
ENV NODE_ENV=production

# Healthcheck
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:8123/api/meta').then(r=>r.ok?process.exit(0):process.exit(1)).catch(()=>process.exit(1))" || exit 1

CMD ["bun", "run", "src/server.ts"]