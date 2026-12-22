import './Capture.css';
import type { CSSProperties } from 'react';
import type { CaptureImage } from '../lib/CaptureImage';
import { captureSources } from '../lib/captureSources';

type Props = {
  readonly capture: CaptureImage;
  readonly isHero?: boolean;
  readonly maxPx?: number;
};

type FrameStyle = CSSProperties & {
  readonly '--shot-w': string;
};

type CropStyle = CSSProperties & {
  readonly '--cx': number;
  readonly '--cy': number;
  readonly '--cw': number;
  readonly '--ar': string;
  readonly '--bw': number;
};

export const Capture = ({ capture, isHero = false, maxPx }: Props) => {
  const { crop } = capture;
  const { src, avifSrcSet, sizes } = captureSources({ capture, maxPx });
  const style: CropStyle = {
    '--cx': crop.x,
    '--cy': crop.y,
    '--cw': crop.w,
    '--ar': `${crop.w} / ${crop.h}`,
    '--bw': crop.bw,
  };

  const frameStyle: FrameStyle = { '--shot-w': `${crop.bw}px` };

  return (
    <div
      className="capture"
      style={frameStyle}
      data-reveal=""
      data-hero-capture={isHero ? '' : undefined}
    >
      <div className="captureShot" style={style}>
        <picture>
          <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />
          <img
            src={src}
            width={capture.width}
            height={capture.height}
            alt={capture.alt}
            loading={isHero ? undefined : 'lazy'}
            fetchPriority={isHero ? 'high' : undefined}
            decoding="async"
          />
        </picture>
      </div>
    </div>
  );
};
