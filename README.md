# Aushadhi

A real-time 3D garden of Indian medicinal plants. The goal: ask a question, and the garden shows you the answer and
its source.

**Status: phase 2 of 7.** The garden has all 30 plants in six areas, part highlighting and a view of the roots. Questions
and sources are not built yet.

Live: https://kanavt15.github.io/Aushadhi/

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
| `npm test` | Random numbers, ground, time of day, plant data and layout, camera, automatic quality |
| `npm run test:e2e` | The built app in a browser: plants, parts, roots, list, slider, effects, keyboard, phone size, no WebGL, clean-up |
| `npm run photos -- 5173` | Not a test: photographs every plant for checking by eye. Needs `npm run dev` running |
| `node tests/speed.mjs <url>`, `node tests/memory.mjs <url>` | Load time, frame times and graphics memory on this machine |

Run `npx playwright install chromium` once before the browser tests.

## How it is organised

- `reference/`: the original prototype. Frozen. The tag `phase-1` holds the test that compared
  the first version with it, pixel by pixel.
- `web/src/garden/`: the 3D engine in plain TypeScript. The app talks to it only through the `Garden` interface in `types.ts`.
- `web/src/plants/`: one data file per plant. A generator for each growth form reads them.
- `web/src/ui/`: the React panels. They call the engine and show what it reports; React does no work per frame.

## Measurements

Desktop: Nvidia RTX 5060 Ti, 60 Hz display, Chromium, 1920x1080, 29 December 2026, with `tests/speed.mjs`.

| What | Result |
|---|---|
| Time to first view, from a local server | 1.3 s |
| Time until all 30 plants have grown | 2.5 s |
| Peak memory of the browser's graphics process while loading, `tests/memory.mjs` | about 0.5 GB |
| Frame time, home view and two plants | median 16.7 ms, 95th percentile 16.8 ms (60 frames a second, the limit of the display) |
| Largest pixel difference between phase 1 and the prototype, ten views | 1 of 255, the same as the prototype against itself |
| Frame rate on a laptop | not measured |
| Frame rate on an Android phone | not measured |

## Botanical names

All 30 names were checked on 29 December 2026 against the World Checklist of Vascular Plants (WCVP), version 16, from the
Royal Botanic Gardens, Kew, licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). 29 match the
accepted name exactly. Hibiscus is accepted as the hybrid *Hibiscus × rosa-sinensis*. Each plant file records the accepted
name, its author and Kew's id.
