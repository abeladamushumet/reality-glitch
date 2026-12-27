# Testing

```bash
npm run test          # unit and integration tests
npm run test:e2e      # browser tests, builds the application first
npm run check         # types, lint, formatting, unit and integration tests, build
```

The browser tests need Chromium once: `npx playwright install chromium`. MP4 recording needs a Chrome build with H.264. Set `CHROME_PATH` to use an installed Chrome. Without H.264 the recording test checks WebM instead.

## What has and has not been verified

| Area                                        | How it was checked                                                                          | Real hardware |
| ------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------- |
| Gesture recognition                         | Real hand model on rendered footage of all seven gestures, at 30 and 15 readings per second | No            |
| Person segmentation, effects, modes         | Real model and real shaders in Chromium, compared by picture                                | No            |
| Camera opening, switching, errors, recovery | Fake media devices, and Chromium's file-backed camera                                       | No            |
| Recording and export                        | File downloaded, container checked, played back and decoded in Chromium                     | No            |
| Physical webcam with a real person          | **Not tested**                                                                              | No            |
| Frame rate on a real graphics card          | **Not tested**                                                                              | No            |
| Windows, Edge, Firefox, Safari, phones      | **Not tested**                                                                              | No            |

### Checklist for a real webcam

1. `npm run dev`, then open the studio and turn on the camera.
2. Compare the resolution shown at the top with what your camera supports.
3. On the practice screen, perform all seven gestures until each is ticked off.
4. In the studio, switch through all eight modes.
5. Turn on **Settings > Show diagnostics** and note frame rate and graphics hardware.
6. Record 20 seconds, download the file and open it in another player.
7. Unplug and reconnect a USB camera while the studio is open.
8. Go back to the landing page and check that the camera light goes off.

## The performer

Gesture tests need footage of hands, and footage of a person raises privacy and licensing questions. This project uses a figure modelled in code (`scripts/performer`). Its hands are the rigged hand meshes of the WebXR Input Profiles, posed by a written choreography.

The real hand model finds these hands reliably, which makes the figure a repeatable subject: the same 25 seconds, with each gesture at a known time. It is still a figure. It has perfect light, no motion blur and one hand shape, so it proves that the pipeline works, not that it works for everyone.

`npm run performer` renders it again (needs ffmpeg).

## Unit tests

`tests/unit` covers finger extension, pinch distance, pose classification and stability, swipes, two hands pulling apart, cooldowns, calibration, smoothing, hand identity, effect envelopes, mode definitions, chaos transitions, camera constraints and errors, recording formats, automatic quality, rate measurement and the particle grid.

`fixtures.ts` holds landmarks that the real model reported for the performer, so the geometry tests run on model output and not on invented numbers.

## Integration tests

`tests/integration` connects real modules and fakes only the browser's hardware interfaces:

- **Camera lifecycle**: switching, late answers, denial, unplugging and reconnecting
- **Vision client**: start-up, one frame in flight, missing models, crashes
- **Gesture to effect**: recorded hands through recognition to effect amounts
- **Recorder**: pauses, encoder failure, empty files, clean-up

## Browser tests

`tests/e2e` runs the production build in Chromium.

- `gestures.spec.ts` steps through the performer clip frame by frame with the real hand model. Time comes from the clip, so the result does not depend on the speed of the machine.
- `studio.spec.ts` gives the performer to Chromium as a camera. It covers the way from landing page to studio, live gestures, the difference between modes, buttons, recording, settings, releasing the camera, requests to other servers, and a lost graphics context.
- `no-camera.spec.ts` covers missing cameras, denied permission (mocked), the sample clip, missing models, missing WebGL, phone and tablet layouts, and the keyboard.

## Demo media

`npm run showcase` creates every image in this repository.

- **Screenshots** (`landing`, `camera-setup`, `practice`, `studio-*`, `recording`, `export`) show the running application, with the performer as the camera.
- **Mode stills and the demo clip** are drawn by the application's own models, gesture engine and shaders, one frame at a time. They show what the studio draws at high quality, not how fast it does so.
