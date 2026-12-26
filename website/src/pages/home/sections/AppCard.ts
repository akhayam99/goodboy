import type { CaptureImage } from '../../../lib/CaptureImage';
import type { SectionGuide } from './SectionGuide';

export type AppCard = {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly href: string;
  readonly capture: CaptureImage;
  readonly guide?: SectionGuide;
};
