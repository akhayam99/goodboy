import type { CaptureCrop } from './CaptureCrop';
import type CAPTURE_WIDTHS from './captureWidths.json';

type CaptureName = keyof typeof CAPTURE_WIDTHS;

export type CaptureImage = {
  readonly name: CaptureName;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly crop: CaptureCrop;
  readonly phone?: {
    readonly name: CaptureName;
    readonly width: number;
    readonly height: number;
  };
};
