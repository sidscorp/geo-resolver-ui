# GeoResolver Frontend

React + MapLibre GL client for the [geo-resolver](https://github.com/sidscorp/geo-resolver) API. Streams LLM resolution steps via SSE and renders the resulting GeoJSON boundary on an interactive map.

## Prerequisites

The backend API must be running. See the [geo-resolver](https://github.com/sidscorp/geo-resolver) repo for setup.

```bash
# In the geo-resolver repo:
make dev-api    # API on :8012
```

## Development

```bash
npm install
npm run dev        # Vite dev server on :5173
npm run test       # Vitest unit tests (API error handling, SSE parsing)
npm run build      # Production build to dist/
```

## Stack

- React 19, TypeScript, Tailwind CSS 4
- MapLibre GL via `react-map-gl`
- Vite 7, ESLint with typescript-eslint
