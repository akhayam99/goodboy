import type { CaptureImage } from './CaptureImage';

export const HOME_HERO = {
  name: 'hero',
  width: 5718,
  height: 3468,
  alt: 'A Harborline session on top, its dev server running in the terminal below, and the checkout page open in the browser on the right',
  crop: { x: 368, y: 102, w: 668, h: 672, bw: 1906 },
} as const satisfies CaptureImage;
