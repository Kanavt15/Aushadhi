# Aushadhi

A real-time 3D garden of Indian medicinal plants. The goal: ask a question, and the garden shows you the answer and
its source.

**Status: phase 1 of 7.** The garden, five plants and the controls work. Questions, sources and the other 25 plants
are not built yet.

## Run it

Needs Node 22.12 or newer.

```
cd web
npm ci
npm run dev
```

## Test it

| Command (in `web/`) | What it checks |
|---|---|
| `npm run typecheck` | Types, in strict mode |
| `npm test` | Random numbers, ground, time of day, plant data, camera, automatic quality |
| `npm run test:e2e` | The built app in a browser: plants, slider, effects, keyboard, phone size, no-WebGL list, clean-up |
| `npm run test:visual` | Ten views against the original prototype, pixel by pixel. Needs a GPU, so it does not run in CI |

Run `npx playwright install chromium` once before the browser tests.

## How it is organised

- `reference/`: the original prototype. Frozen; the visual test compares against it.
- `web/src/garden/`: the 3D engine in plain TypeScript. The app talks to it only through the `Garden` interface in `types.ts`.
- `web/src/plants/`: one data file per plant. A generator for each growth form reads them.
- `web/src/ui/`: the React panels. They call the engine and show what it reports; React does no work per frame.

## Measurements

| What | Result |
|---|---|
| Largest pixel difference from the prototype, ten views | 1 of 255, the same as the prototype against itself |
| Frame rate on a laptop | not measured |
| Frame rate on an Android phone | not measured |
| Time to first view | not measured |

## Botanical names

The five names have not been checked against Kew's Plants of the World Online yet: the site blocks automated requests.
Each plant file has a `nameCheck` field for the result.
