import type { CaptureImage } from './CaptureImage';

export const HOME_HERO = {
  name: 'hero',
  width: 3456,
  height: 2160,
  alt: 'A Harborline session on top, its dev server running in the terminal below, and the checkout page open in the browser on the right',
  crop: { x: 236, y: 44, w: 752, h: 708, bw: 1728 },
} as const satisfies CaptureImage;
