# Contributing

## Setup

```bash
npm install
npm run dev
```

Node.js 22.12 or newer. The sample clip in the studio replaces a camera during development.

Browser tests need Chromium once: `npx playwright install chromium`.

## Before you commit

```bash
npm run check      # types, lint, formatting, tests, build
npm run test:e2e   # when you changed the interface, vision, shaders or recording
```

`npm run format` fixes formatting.

## Where code belongs

[ARCHITECTURE.md](ARCHITECTURE.md) describes the modules. A few rules keep them apart:

- Code in `src/features` does not import from `src/components`, `src/stores` or `src/studio`.
- Values that change every frame stay out of React state and out of the stores.
- Hardware is passed in as a parameter (`mediaDevices`, a worker factory, a clock), so tests can replace it.
- Every gesture also has a button and a key.

### Add an effect

1. Add its key to `EFFECT_KEYS` in `src/features/effects/params.ts`, and to `LAYERS` if people should control it.
2. Read the uniform `u_<key>` in `compose.frag`. For `finish.frag`, also add the key to the list in `VisualEngine.applyEffects`.
3. If it moves the picture, add it to `MOTION_KEYS` in `EffectDirector.ts`, so that reduced motion softens it.
4. Use `u_tickRate` for anything that jumps, so that reduced flashing slows it down.

### Add a mode

Add an entry to `MODES` in `src/features/effects/modes.ts`. The interface, shortcuts and tests pick it up, except for the count in `effects.test.ts` and the grid in `ModeStrip.tsx`.

### Write shaders

Use `tap()` instead of `texture()`. Windows browsers translate GLSL to Direct3D, which can reject lookups with implicit derivatives inside branches and loops.

## Conventions

- Strict TypeScript, without `any` and without suppressed errors.
- Comments explain reasons that the code cannot show.
- Text in the interface uses plain words, sentence case and no exclamation marks.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org), for example `feat: add mirror mode`.

## Tests

Test behaviour that could break: geometry, timing, state changes, clean-up. For gesture changes, run `npx playwright test gestures`, which uses the real hand model.

Never commit footage of real people.

## Upgrading MediaPipe

Read the reason for the pinned version in [ARCHITECTURE.md](ARCHITECTURE.md#decisions) first.
