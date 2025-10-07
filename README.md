# UltraCylinder WebGPU

Hydraulic cylinder design and visualization tool with comprehensive API support.

## Description

UltraCylinder WebGPU is an engineering application for hydraulic cylinder specification and configuration. The project provides a clean API-driven architecture for cylinder design with real-time parameter adjustment.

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
bun run dev

# Build
bun run build:web
```

## Roadmap

- Extended series library (20+ additional cylinder series planned)
- Enhanced material database
- Advanced rendering capabilities

## License

Licensed under the Apache License, Version 2.0 - see [LICENSE](LICENSE) file for details.