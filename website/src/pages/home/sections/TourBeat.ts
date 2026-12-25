import type { CaptureImage } from '../../../lib/CaptureImage';
import type { SectionGuide } from './SectionGuide';
import type { TourLayout } from './TourLayout';

export type TourBeat = {
  readonly id: string;
  readonly title: string;
  readonly rest: string;
  readonly lead: string;
  readonly href: string;
  readonly about: string;
  readonly guide?: SectionGuide;
  readonly capture: CaptureImage;
  readonly layout: TourLayout;
  readonly hasDownload?: boolean;
};
