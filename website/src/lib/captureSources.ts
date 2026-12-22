import type { CaptureImage } from './CaptureImage';
import CAPTURE_WIDTHS from './captureWidths.json';

type Params = {
  readonly capture: CaptureImage;
  readonly maxPx?: number;
};

const PHONE_MAX_PX = 759;
const PHONE_FRAME_PX = 64;
const WIDE_FRAME_PX = 64;
const WIDE_MAX_PX = 1263;
const STAGE_MAX_PX = 1200;
const RATIO_DIGITS = 3;

type FileParams = {
  readonly capture: CaptureImage;
  readonly width: number;
  readonly extension: 'avif' | 'webp';
};

const fileOf = ({ capture, width, extension }: FileParams) =>
  `/home/cap-${capture.name}-${width}.${extension}`;

export const captureSources = ({ capture, maxPx = STAGE_MAX_PX }: Params) => {
  const widths = CAPTURE_WIDTHS[capture.name];
  const ratio = (capture.crop.bw / capture.crop.w).toFixed(RATIO_DIGITS);
  const widestPx = Math.min(maxPx, capture.crop.bw);
  return {
    src: fileOf({ capture, width: widths[0], extension: 'webp' }),
    avifSrcSet: widths
      .map((width) => `${fileOf({ capture, width, extension: 'avif' })} ${width}w`)
      .join(', '),
    sizes: `(max-width: ${PHONE_MAX_PX}px) calc((100vw - ${PHONE_FRAME_PX}px) * ${ratio}), (max-width: ${WIDE_MAX_PX}px) min(calc(100vw - ${WIDE_FRAME_PX}px), ${widestPx}px), ${widestPx}px`,
  };
};
