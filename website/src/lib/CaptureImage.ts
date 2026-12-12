import type { CaptureCrop } from './CaptureCrop';

export type CaptureImage = {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly crop: CaptureCrop;
};
