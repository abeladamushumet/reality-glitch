# Computer vision

Two MediaPipe models run in one Web Worker. Everything after them, from smoothing to gestures, is part of this repository.

## Models

| Model                       | File                                | Size   | Result                                                           |
| --------------------------- | ----------------------------------- | ------ | ---------------------------------------------------------------- |
| Hand Landmarker             | `hand_landmarker.task`              | 7.8 MB | 21 points per hand in image and world coordinates, left or right |
| Selfie Segmenter, landscape | `selfie_segmenter_landscape.tflite` | 250 KB | How likely each pixel is to belong to a person                   |

Both are Google models under the Apache License 2.0 and are served with the application. [Third-party work](THIRD_PARTY.md) explains where the files come from and how they were checked.

The landscape segmenter works on 256 × 144 pixels. The mask is coarse, which is why it is refined on the GPU. Pose tracking was considered and left out: no gesture needs it, and it would add a third model to every frame.

## Inference

- Frames are scaled to 512 pixels on the long side and transferred to the worker without copying.
- One frame is in flight at a time. If the models are slower than the camera, frames are skipped and never queued, so delay cannot build up.
- Hands are detected at most 30 times a second, less on low quality levels. There the person is segmented on every second frame.
- Timestamps come from the page's clock and always increase, which MediaPipe requires.
- The worker tries the GPU first and falls back to the CPU. It goes straight to the CPU when the browser only emulates a GPU.

Each model starts on its own. If only segmentation fails, the whole picture is treated as the subject. If hand tracking fails, every effect still has a button and a key.

## From landmarks to a tracked hand

`HandTracker` gives each hand an identity by matching it to the nearest hand of the previous reading. Left and right labels only add a penalty, because they flicker when hands cross. A hand may be missing for 260 ms before it counts as gone.

All coordinates are converted to mirror view. Moving towards your own left always lowers x, whatever the preview shows, so "swipe left" means your left.

A [One Euro filter](https://gery.casiez.net/1euro/) smooths each coordinate. It filters strongly while a hand is still, where jitter is visible, and lightly while it moves, where delay is.

## Poses

Poses are measured in **world landmarks**, which are in metres and do not change with distance from the camera.

**Finger extension** is the smaller of two scores:

- _Straightness_: the cosine of the angle between the segment above the knuckle and the fingertip segment, mapped from 0 to 0.8.
- _Reach_: the distance from wrist to fingertip, divided by the distance from wrist to middle joint, mapped from 0.88 to 1.14.

Each score alone misreads some viewing angles. Requiring both removes most of those errors.

**Pinch ratio** is the distance from thumb tip to index tip, divided by the distance from wrist to middle knuckle.

| Pose         | Condition at 50% sensitivity                                                               |
| ------------ | ------------------------------------------------------------------------------------------ |
| Pinch        | Ratio below 0.42 to start and above 0.62 to end, and another finger more than 45% extended |
| Index finger | Index above 65% extended, the others below 35%                                             |
| Fist         | All four fingers below 35%                                                                 |
| Palm         | All four fingers above 65%                                                                 |

A pose counts after it was held for 90 ms (pinch) to 220 ms (palm), and ends after 160 ms without it. Poses are ignored while a hand travels faster than 1.1 picture widths per second, and for 450 ms after a swipe, because hands open at the end of one.

## Movements

**Swipe.** Within 340 ms the palm must cover 24% of the picture's width, at 0.95 widths per second or more, and move at least 1.8 times further sideways than up or down. For the next second no swipe counts, which also swallows the way back.

**Two hands apart.** Within 650 ms the gap must grow by 24% of the picture's width, and each hand must contribute at least 22% of that growth. Two hands that are only visible, or one hand waving past the other, do nothing.

The sensitivity slider moves the distance, speed and extension limits together. **Measure my hand** takes the median of 24 readings of an open and a pinching hand, and places the pinch limits at 28% and 48% between them.

## Mask refinement

1. **Edges.** A 5 × 5 joint bilateral filter averages the mask only over pixels of similar colour, so its edge follows the edge in the picture.
2. **Feathering.** Confidence from 0.32 to 0.72 becomes a soft transition.
3. **Time.** Small changes are averaged over about 50 ms, which removes flicker. Large ones pass at once, because they are movement.

## Limits

- Fast hands blur, and blurred hands are found less reliably. More light shortens exposure and helps more than any setting.
- A pinch pointing straight at the camera hides the fingertips and may be missed.
- The segmenter was trained for one or two people near the camera. Distant people and large held objects may be cut off.
- The thresholds were tuned on a computer-generated figure. Expect to adjust sensitivity for real hands.
