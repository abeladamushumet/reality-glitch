# Third-party work

## Models

### Hand Landmarker

`public/models/hand_landmarker.task`, by Google, Apache License 2.0. SHA-256:

```text
fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1
```

### Selfie Segmenter, landscape

`public/models/selfie_segmenter_landscape.tflite`, by Google, Apache License 2.0. SHA-256:

```text
490e9ea734313e0de10fa0cd9e3c6133e36ea4db2b7a49bde9ef019f72796b8e
```

This file was taken from an npm package that redistributes it, because Google's download server was not reachable during development. It was compared with `selfie_segmentation_landscape.tflite` in Google's own `@mediapipe/selfie_segmentation` package: all operators, tensors and weights are identical. The only addition is the metadata block that MediaPipe Tasks requires.

To replace it with a direct download, get `selfie_segmenter_landscape.tflite` from the [MediaPipe model page](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter#models).

## Shipped with the application

| Component                                      | Licence    |
| ---------------------------------------------- | ---------- |
| MediaPipe Tasks Vision 0.10.35                 | Apache-2.0 |
| React, React DOM                               | MIT        |
| Zustand                                        | MIT        |
| Lucide icons                                   | ISC        |
| Anybody and Hanken Grotesk, through Fontsource | OFL-1.1    |

## Used to create test footage

| Component                                    | Licence |
| -------------------------------------------- | ------- |
| Three.js                                     | MIT     |
| WebXR Input Profiles assets (`generic-hand`) | MIT     |

The performer, its room and choreography, the character set of Matrix Mode, the gesture icons and the logo were made for this project.
