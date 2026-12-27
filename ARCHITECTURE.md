# Architecture

Reality Glitch is a static web application. Everything from camera to video file happens in one browser tab.

```mermaid
flowchart LR
  Camera[CameraController] --> Video[video element]
  Video -- every new frame --> Engine[VisualEngine, WebGL 2]
  Video -- one bitmap at a time --> Worker
  subgraph Worker[Vision worker]
    Hands[Hand Landmarker]
    Person[Image Segmenter]
  end
  Hands -- landmarks --> Tracker[HandTracker]
  Tracker --> Gestures[GestureEngine]
  Gestures -- events --> Director[EffectDirector]
  Buttons[Buttons and keys] --> Director
  Director -- effect amounts --> Engine
  Person -- mask --> Engine
  Tracker -- hand motion --> Engine
  Engine --> Canvas[canvas]
  Canvas --> Recorder[RecorderController] --> File[MP4 or WebM]
```

## Where things live

| Path                       | Responsibility                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `src/app`, `src/pages`     | Routing and the four screens: landing, setup, practice, studio                      |
| `src/components`           | Interface parts. They read stores and call the runtime, and contain no studio logic |
| `src/studio`               | `StudioRuntime` connects all parts and owns the animation loop                      |
| `src/features/camera`      | Opening, switching, recovering and releasing the camera                             |
| `src/features/vision`      | The inference worker, its client, hand identity and smoothing                       |
| `src/features/gestures`    | From landmarks to gesture events                                                    |
| `src/features/effects`     | Modes, effect amounts and how gestures change them over time                        |
| `src/features/recording`   | Format detection and the recording lifecycle                                        |
| `src/features/diagnostics` | Rate measurement and automatic quality                                              |
| `src/graphics`             | The WebGL engine, particle system, frame history and shaders                        |
| `src/stores`               | `settings` (saved) and `session` (what the runtime reports)                         |

Dependencies point one way. The interface knows the runtime, the runtime knows the features, and the features know neither. That is why the camera, gesture, effect and recording code can be tested without a browser.

## One frame

`StudioRuntime.tick` runs on every animation frame:

1. If the camera delivered a new frame, offer it to the vision worker. The worker takes it only when it is idle.
2. Move the displayed hand positions towards the latest detection.
3. Let the `EffectDirector` advance all envelopes and return the effect amounts.
4. Render.
5. Tell the interface about changes, if there are any.

Vision results arrive between frames. They update the hands, run gesture recognition and upload the mask, and never wait for the renderer.

### Keeping React out of the loop

Landmarks, effect envelopes and particle state live in plain objects. The runtime compares what the interface displays with its previous value and writes to the store only on a change, plus twice a second for diagnostics. The interface therefore re-renders when a gesture starts, not 60 times a second.

## Camera

`CameraController` is a small state machine: `idle`, `starting`, `live`, `error`.

- Resolution is requested as `ideal`, the chosen device as `exact`. A camera without 1080p still opens. A different camera than the chosen one never does.
- The interface shows `track.getSettings()`, which is what the camera really sends.
- Every start gets a session number. If the user leaves while the browser is still opening the camera, the late stream is stopped at once.
- When a device disappears, the controller waits for `devicechange` and reopens it.

Setup, practice and studio share one stream. Going back to the landing page stops it.

## Gestures and effects

[Computer vision](docs/COMPUTER_VISION.md) covers recognition. Its output is a list of events, such as `start palm`, `end palm` or `trigger swipe-left`.

`EffectDirector` turns events into numbers between 0 and 1. It combines four sources: the mode's resting amounts, the sliders, the layers, and envelopes started by gestures or buttons. A gesture and its button call the same code, so they cannot drift apart. Each amount approaches its target exponentially, which makes every change a transition and keeps the timing independent of the frame rate.

## Rendering

All passes draw one full-screen triangle, except the particles.

| Pass      | Output               | Purpose                                                                              |
| --------- | -------------------- | ------------------------------------------------------------------------------------ |
| `ingest`  | source               | Camera frame, mirrored if wanted, or a stored frame while time runs backwards        |
| `mask`    | mask, half size      | Snaps the model's soft mask to picture edges and removes flicker                     |
| `motion`  | motion, quarter size | Recent movement with a fading tail                                                   |
| `plate`   | room, half size      | Learns the room behind the person and fills in what was never visible                |
| `store`   | history layer        | 24 times a second: picture plus mask, for echoes and reversing                       |
| `compose` | picture              | Tearing, waves, splitting, person and room separation, dissolve, ghosts, frozen copy |
| `trails`  | picture              | Light trails that fade towards violet                                                |
| particles | particle layer       | Simulation by transform feedback, then points                                        |
| `finish`  | output               | Characters, outline, particles, noise, scanlines                                     |
| `present` | canvas               | Shows the output. During a freeze only this pass runs                                |

Clean Camera skips from `store` to `present`.

### Particles

There is one particle per grid cell of the picture. Position, velocity, age, seed and colour sit in two vertex buffers that alternate as input and output of transform feedback, so particle data never returns to JavaScript.

`releaseAmount` in `common.glsl` decides when a cell comes loose. The picture and the particle shader call the same function with the same cell, which is why a block of the body disappears exactly when its particle takes off.

### Fixed canvas size

The canvas always has the camera's size. Quality levels change only the internal render size, because resizing a canvas in the middle of a recording would break the video.

## Recording

`RecorderController` records `canvas.captureStream()` with `MediaRecorder`. The file extension follows the type the recorder reports, not the one that was requested. One-second chunks mean that a failing encoder loses at most the last second. Automatic quality is paused while recording.

## Decisions

**WebGL 2 directly, without Three.js.** The studio has no 3D scene, camera or meshes. It has full-screen passes and one point cloud. A small wrapper for programs and targets (about 250 lines) covers that. Three.js is a development dependency, used only to render the test figure.

**Transform feedback for particles.** The usual alternative stores state in floating-point textures, which needs an optional extension. Transform feedback is part of WebGL 2 itself.

**MediaPipe pinned to 0.10.35.** Later releases send usage metrics to Google: version 1.5.0 documents this in its privacy notice and contains the endpoint. That would contradict what this application promises. Version 0.10.35 contains no such endpoint, and it includes the ES module runtime that module workers need. The content security policy also blocks any request to another origin. Check both before upgrading.

**A fresh runtime module per model.** Each MediaPipe task consumes a factory that its runtime script defines when evaluated, and a browser evaluates an ES module once per URL. The worker adds a different query string for each task, otherwise the second model fails to start.

**Avoiding emulated GPUs for inference.** Without hardware acceleration, browsers emulate WebGL in software. Hand detection there took about 790 ms per frame on the "GPU" path, against roughly 90 ms on the CPU path. The worker checks the renderer's name and chooses the CPU in that case.

**Hash routes.** They work on every static host without rewrite rules.
