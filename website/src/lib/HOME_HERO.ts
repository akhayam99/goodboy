import type { CaptureImage } from './CaptureImage';

export const HOME_HERO = {
  name: 'hero',
  width: 5718,
  height: 3732,
  alt: 'A Harborline session where the Lead has three agents on one task, two done and one still reviewing, with the test run in the terminal below and the changes on the right',
  crop: { x: 366, y: 102, w: 666, h: 540, bw: 1906 },
} as const satisfies CaptureImage;
