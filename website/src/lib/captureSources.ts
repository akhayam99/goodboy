import type { CaptureImage } from './CaptureImage';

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
};

const fileOf = ({ capture, width }: FileParams) => `/home/cap-${capture.name}-${width}.webp`;

export const captureSources = ({ capture, maxPx = STAGE_MAX_PX }: Params) => {
  const half = capture.width / 2;
  const ratio = (capture.crop.bw / capture.crop.w).toFixed(RATIO_DIGITS);
  const widestPx = Math.min(maxPx, capture.crop.bw);
  return {
    src: fileOf({ capture, width: half }),
    srcSet: `${fileOf({ capture, width: half })} ${half}w, ${fileOf({ capture, width: capture.width })} ${capture.width}w`,
    sizes: `(max-width: ${PHONE_MAX_PX}px) calc((100vw - ${PHONE_FRAME_PX}px) * ${ratio}), (max-width: ${WIDE_MAX_PX}px) min(calc(100vw - ${WIDE_FRAME_PX}px), ${widestPx}px), ${widestPx}px`,
  };
};
