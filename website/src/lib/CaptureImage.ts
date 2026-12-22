import type { CaptureCrop } from './CaptureCrop';
import type CAPTURE_WIDTHS from './captureWidths.json';

export type CaptureImage = {
  readonly name: keyof typeof CAPTURE_WIDTHS;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly crop: CaptureCrop;
};
