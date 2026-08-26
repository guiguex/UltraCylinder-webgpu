# UltraCylinder WebGL (Babylon.js)

Hydraulic cylinder design and visualization tool with comprehensive API support.

## Description

UltraCylinder WebGL (Babylon.js) is an engineering application for hydraulic cylinder specification and configuration. The project provides a clean API-driven architecture for cylinder design with real-time parameter adjustment. Backend rendering is done server-side via `@napi-rs/canvas` (Skia) — the `/api/frame` endpoint returns PNG frames of the current cylinder.

## Features

- Multi-series cylinder design (HTR, HTH, HCL series)
- Real-time parameter configuration
- Material selection and calculations
- Cross-platform deployment (Desktop, Web, Mobile)
- RESTful API architecture

## API Structure

Key endpoints for practical integration:

- `GET /api/meta` - Series database and materials
- `GET /api/state` - Current configuration
- `POST /api/state` - Update configuration
- `GET /api/derived` - Calculated parameters
- `GET /api/frame` - Rendered visualization

## Technology

**Backend**: Bun.js, Elysia.js, TypeScript, Zod validation
**Frontend**: TypeScript, Alpine.js, Preact
**Deployment**: Wails (desktop), Capacitor (mobile), PWA (web)

## Installation

```bash
# Development
bun install
bun run dev          # hot reload via `bun --hot`

# Build (frontend TS → public/)
bun run build:web

# Build (server bundle → public/server.js, Docker-ready)
bun run build
```

## 🐳 Docker

### Build + run (sans tunnel)

```bash
docker build -t ultracylinder-webgl:latest .
docker run -d -p 8123:8123 --name ultracylinder-webgl ultracylinder-webgl:latest
```

Puis ouvrir [http://localhost:8123](http://localhost:8123).

### Avec Cloudflare Tunnel (recommandé pour prod)

```bash
# 1. Créer le fichier .env depuis le template
cp .env.example .env
# Éditer .env : TUNNEL_TOKEN + TUNNEL_HOSTNAME (depuis le dashboard CF)

# 2. Lancer le stack complet (Bun + cloudflared)
docker compose up -d

# 3. Vérifier
docker compose ps
docker compose logs cloudflared
curl -s https://$TUNNEL_HOSTNAME/api/meta | jq
```

Le `docker-compose.yml` démarre :
- `ultracylinder` : image Bun locale (buildée depuis `Dockerfile`)
- `cloudflared` : sidecar officiel `cloudflare/cloudflared:2024.12.2` qui route le trafic du tunnel vers `ultracylinder:8123`

Notes :
- Le port local `8123` n'est exposé que sur `127.0.0.1` (sécurité). Le trafic externe passe par le tunnel.
- Le `TUNNEL_TOKEN` doit correspondre à un tunnel déjà configuré dans le dashboard Cloudflare. Crée le tunnel ici : https://one.dash.cloudflare.com → Zero Trust → Networks → Tunnels.
- Le `TUNNEL_HOSTNAME` (ex: `ultracylinder.guig.dev`) doit avoir un DNS CNAME pointant vers `<UUID>.cfargotunnel.com` (géré auto par CF si la zone `guig.dev` est sur Cloudflare).

## Roadmap

- Extended series library (20+ additional cylinder series planned)
- Enhanced material database
- Advanced rendering capabilities

## License

Licensed under the Apache License, Version 2.0 - see [LICENSE](LICENSE) file for details.