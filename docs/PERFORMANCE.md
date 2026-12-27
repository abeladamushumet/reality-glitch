# Performance

## Measurements

These numbers come from a virtual machine **without a graphics card**. Chromium drew everything in software on two shared processor cores, while the same cores ran both models. They show that the studio degrades gracefully. They say nothing about how fast it runs on a GPU, which **has not been measured**.

Environment: Chromium 159 (headless), Linux, llvmpipe software renderer, 1280 × 720 sample clip, automatic quality, which settled on Minimal (576 × 324, 11,060 particles).

| Mode              | Rendering | Hand readings | Camera to gesture |
| ----------------- | --------- | ------------- | ----------------- |
| Reality Break     | 9 FPS     | 3 per second  | 301 ms            |
| Digital Ghost     | 8 FPS     | 3 per second  | 344 ms            |
| Matrix Mode       | 7 FPS     | 3 per second  | 363 ms            |
| Human Glitch      | 7 FPS     | 3 per second  | 380 ms            |
| Particle Universe | 8 FPS     | 3 per second  | 313 ms            |
| Frozen Moment     | 9 FPS     | 3 per second  | 347 ms            |
| Chaos Mode        | 8 FPS     | 3 per second  | 317 ms            |
| Clean Camera      | 11 FPS    | 4 per second  | 262 ms            |

Memory after forced garbage collection, on the main thread:

| Moment                              | JavaScript heap | DOM nodes |
| ----------------------------------- | --------------- | --------- |
| Chaos Mode, start                   | 4.5 MB          | 588       |
| Chaos Mode, after 3 minutes         | 4.6 MB          | 590       |
| After reopening the studio 10 times | 4.9 MB          | 387       |

This does not include the worker's WebAssembly memory or GPU memory.

### Measure your own machine

**Settings > Show diagnostics** shows live numbers. For a full run, with the application served by `npm run preview`:

```bash
# PowerShell: $env:HEADED = "1"; node scripts/measure.mjs
HEADED=1 node scripts/measure.mjs
```

The targets are 30 to 60 rendered frames and 15 to 30 hand readings per second, with gestures answered in under 100 ms plus the time a pose must be held. Whether a given laptop reaches them is open until it is measured.

## Rendering strategy

- Camera frames are uploaded only when `requestVideoFrameCallback` reports a new one, not on every screen refresh.
- Mask and room run at half size, motion at a quarter.
- Trails, particles, characters and outlines cost nothing while they are off.
- During a freeze only the final pass runs.
- Large resources are allocated once. The frame history is a fixed ring of 48 frames of 640 × 360, about 44 MB of GPU memory.
- Changing quality or camera size releases the old resources first.

## Particles

Simulation is a vertex shader with transform feedback, so its cost on the processor is one draw call. Particles that are not visible are moved outside the clip volume before rasterisation. Each particle is born, ages and returns to its cell. None are created or destroyed, so memory cannot grow.

## Automatic quality

| Level    | Render size | Particles | Hand readings, at most | Segmentation        |
| -------- | ----------- | --------- | ---------------------- | ------------------- |
| High     | 100%        | 110,000   | 30 per second          | Every reading       |
| Balanced | 80%         | 56,000    | 30 per second          | Every reading       |
| Light    | 60%         | 26,000    | 20 per second          | Every other reading |
| Minimal  | 45%         | 11,000    | 15 per second          | Every other reading |

The studio starts on Balanced. After 1.5 seconds of frames slower than 24 ms it steps down. After 12 seconds of frames faster than 18.5 ms it steps up. A level that proved too slow is not tried again, which prevents switching back and forth. Quality never changes while recording.

## Known limits

- Transferring frames to the worker and reading the mask back cost time on every reading. On integrated graphics, inference and drawing also share one GPU.
- On displays above 60 Hz the studio draws at the display's rate.
- 1080p more than doubles the pixels of 720p. Start with 720p on integrated graphics.
