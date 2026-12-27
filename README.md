# Reality Glitch

**Your gestures. Your reality. Your rules.**

A webcam effects studio you control with your hands. Raise a finger and the picture tears apart. Open your palm and you dissolve into particles. Pinch to gather them, close your fist to stop time, and record the result as a video.

It runs entirely in the browser. There is no server, and no camera picture leaves your device.

![A figure raises a finger and the picture glitches, opens a palm and breaks into particles, then pinches to pull them into a spiral](docs/media/demo.gif)

> The subject in every image here is a computer-generated figure that acts as the camera, so that no real person appears. Hand tracking, segmentation, gestures and effects are the application's real output. The animation was rendered frame by frame ([how](docs/TESTING.md#demo-media)). The full clip is [docs/media/demo.mp4](docs/media/demo.mp4).

## What it does

- **Seven gestures**, recognised from 21 tracked points per hand
- **Eight visual modes**, each with its own controls
- **A GPU particle system** with up to 110,000 particles that react to your hands
- **Person segmentation**, so effects can break you up and leave the room intact
- **Recording** of exactly what is on screen, as MP4 or WebM
- **Buttons and keys for everything**, so gestures are optional
- **Reduced motion and reduced flashing** settings

|                                                                     |                                                                       |
| ------------------------------------------------------------------- | --------------------------------------------------------------------- |
| ![Reality Break in the studio](docs/media/studio-reality-break.jpg) | ![A pinch gathers particles](docs/media/studio-gesture-pinch.jpg)     |
| ![Particle Universe](docs/media/studio-particle-universe.jpg)       | ![Practising gestures with tracked hands](docs/media/practice.jpg)    |
| ![Camera setup](docs/media/camera-setup.jpg)                        | ![The export dialog with a finished recording](docs/media/export.jpg) |

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/abeladamushumet/reality-glitch.git
cd reality-glitch
npm install
npm run dev
```

Open <http://localhost:5173>, choose **Start studio**, then **Turn on camera**, and allow access when the browser asks. No camera at hand? Choose **Use the sample clip**.

For a production build:

```bash
npm run build
npm run preview
```

## Gestures

| Gesture         | Effect           | Key | How                                                                                     |
| --------------- | ---------------- | --- | --------------------------------------------------------------------------------------- |
| Index finger    | Glitch           | `G` | Raise it and keep the other fingers folded. Lasts as long as you hold it.               |
| Open palm       | Particle breakup | `B` | You break up from where your hand is. Also unfreezes a frozen scene.                    |
| Pinch           | Gather particles | `P` | Touch thumb and index finger with the other fingers open. Move to pull particles along. |
| Closed fist     | Freeze           | `F` | Stops the picture. In Frozen Moment it leaves a frozen copy of you instead.             |
| Swipe left      | Reverse          | `Z` | Sweep towards your own left. Plays up to two seconds backwards.                         |
| Swipe right     | RGB displacement | `X` | Sweep towards your own right.                                                           |
| Two hands apart | Explosion        | `E` | Bring both hands together, then pull them apart quickly.                                |

`1` to `8` choose a mode and `R` starts and stops recording.

The practice screen ticks off each gesture as it is recognised. If pinches are missed there, **Measure my hand** sets the thresholds from your own hand.

## Modes

| Mode              | What happens                                                                   |
| ----------------- | ------------------------------------------------------------------------------ |
| Reality Break     | A steady signal that tears, splits and scrambles when you raise a finger       |
| Digital Ghost     | Tinted copies of you, a few moments behind, with light trails                  |
| Matrix Mode       | You, redrawn in falling characters from an alphabet generated in code          |
| Human Glitch      | Only the person is sliced and dissolved. The room stays still                  |
| Particle Universe | You become a cloud of points that your hands can push around                   |
| Frozen Moment     | A fist leaves a frozen copy of you. Pinch to move it, open your palm to let go |
| Chaos Mode        | Drifts between combinations of effects on its own                              |
| Clean Camera      | The camera picture with nothing added                                          |

The **Layers** tab adds any of 14 effects on top of the current mode.

## Record a video

1. Press **Record** (or `R`). The menu next to it lists the formats your browser can really encode.
2. **Pause** and **Resume** as you like, then press **Stop**.
3. Watch the preview and choose **Download**, or **Discard** to throw it away.

Recordings contain the picture with effects. The hand skeleton and the interface are never included, and there is no sound. Keep the tab visible while recording, because browsers stop drawing hidden tabs.

## Browser support

The studio needs WebGL 2, WebAssembly, module workers and camera access over HTTPS or localhost.

| Browser              | Status                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------- |
| Chrome 159 (Linux)   | Tested with automated browser tests                                                     |
| Edge, other Chromium | Expected to work, not tested                                                            |
| Firefox, Safari      | The required features exist, but neither has been tested. Recording formats will differ |

## Troubleshooting

| Problem                   | What to try                                                                                                       |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| The camera does not open  | Close other apps that use it. On Windows, check Settings > Privacy & security > Camera.                           |
| The browser never asks    | It remembers an earlier answer. Reset the camera permission from the icon in the address bar.                     |
| Hands are not found       | Light them from the front, stay about an arm's length away, and keep the whole hand in the picture.               |
| It is slow                | Turn on hardware acceleration in the browser. **Settings > Show diagnostics** names the graphics hardware in use. |
| "Hand tracking failed"    | Press **Retry**. If it persists, check that `public/models` holds two files and that `npm install` finished.      |
| No MP4 in the format menu | That browser cannot encode it. Record WebM instead.                                                               |

## Known limitations

- It has not been verified with a physical webcam or a real graphics card yet. See [what has been tested](docs/TESTING.md#what-has-and-has-not-been-verified).
- The person mask trails very fast movement slightly, because segmentation takes longer than drawing.
- The room behind you is learned while you move. Areas the camera never saw are filled in from their surroundings.
- When tracking drops to about 10 readings per second, a hand moving quickly out of the picture can be misread as a fist.
- WebM files from some browsers carry no duration, so some players cannot seek in them.

## How it is built

React 19, TypeScript, Vite and Tailwind CSS for the interface. MediaPipe for hand landmarks and segmentation, in a worker. WebGL 2 and GLSL, without a 3D library, for effects and particles.

| Document                                   | Contents                                               |
| ------------------------------------------ | ------------------------------------------------------ |
| [Architecture](ARCHITECTURE.md)            | Modules, data flow and the reasons behind main choices |
| [Computer vision](docs/COMPUTER_VISION.md) | Models, gesture geometry, smoothing and thresholds     |
| [Performance](docs/PERFORMANCE.md)         | Strategy, quality levels and measurements              |
| [Testing](docs/TESTING.md)                 | What is tested, how, and what is not                   |
| [Privacy](docs/PRIVACY.md)                 | What happens to the camera picture                     |
| [Deployment](docs/DEPLOYMENT.md)           | Hosting requirements                                   |
| [Contributing](CONTRIBUTING.md)            | Setup, conventions and checks                          |
| [Third-party work](docs/THIRD_PARTY.md)    | Models, libraries, fonts and their licences            |

## Licence

[Apache License 2.0](LICENSE). Third-party components keep their own licences.
