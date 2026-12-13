import type { CaptureImage } from '../../../lib/CaptureImage';

export type TourBeat = {
  readonly id: string;
  readonly title: string;
  readonly rest: string;
  readonly lead: string;
  readonly href: string;
  readonly about: string;
  readonly capture: CaptureImage;
};
