import { expect, test } from '@playwright/test';
import { HARNESS } from './helpers';

interface RecordedEvent {
  time: number;
  type: string;
  gesture: string;
}

/** What the performer does, and when (seconds). See scripts/performer/choreography.js. */
const EXPECTED: [gesture: string, from: number, to: number][] = [
  ['point', 1.9, 2.8],
  ['palm', 5.1, 5.9],
  ['pinch', 8.9, 9.6],
  ['fist', 12.5, 13.1],
  ['palm', 14.6, 15.4],
  ['swipe-left', 17.1, 17.7],
  ['swipe-right', 19.6, 20.1],
  ['palm', 21, 21.8],
  ['spread', 22.4, 23.1],
];

test.describe('real hand model on the performer clip', () => {
  test.setTimeout(400_000);

  for (const fps of [30, 15]) {
    test(`recognises all seven gestures, in order, at ${fps} readings per second`, async ({
      page,
    }) => {
      await page.goto(`${HARNESS}/gestures.html`);
      await page.waitForFunction('window.runGestures');
      const { events } = (await page.evaluate(`window.runGestures(${fps}, 0.5)`)) as {
        events: RecordedEvent[];
      };
      const recognised = events.filter((event) => event.type !== 'end');
      EXPECTED.forEach(([gesture, from, to], i) => {
        expect(recognised[i]?.gesture, `gesture ${i + 1}`).toBe(gesture);
        expect(recognised[i]?.time).toBeGreaterThan(from);
        expect(recognised[i]?.time).toBeLessThan(to);
      });
      // Only the palms still held up after the spread may follow.
      const extra = recognised.slice(EXPECTED.length).map((event) => event.gesture);
      expect(extra.filter((gesture) => gesture !== 'palm')).toEqual([]);
    });
  }
});
