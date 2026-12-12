import './Capture.css';
import type { CSSProperties } from 'react';
import type { CaptureImage } from '../lib/CaptureImage';
import { captureSources } from '../lib/captureSources';

type Props = {
  readonly capture: CaptureImage;
  readonly isHero?: boolean;
};

type CropStyle = CSSProperties & {
  readonly '--cx': number;
  readonly '--cy': number;
  readonly '--cw': number;
  readonly '--ar': string;
  readonly '--bw': number;
};

export const Capture = ({ capture, isHero = false }: Props) => {
  const { crop } = capture;
  const { src, srcSet, sizes } = captureSources({ capture });
  const style: CropStyle = {
    '--cx': crop.x,
    '--cy': crop.y,
    '--cw': crop.w,
    '--ar': `${crop.w} / ${crop.h}`,
    '--bw': crop.bw,
  };

  return (
    <div className="capture" data-reveal="" data-hero-capture={isHero ? '' : undefined}>
      <div className="captureShot" style={style}>
        <img
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          width={capture.width}
          height={capture.height}
          alt={capture.alt}
          loading={isHero ? undefined : 'lazy'}
          fetchPriority={isHero ? 'high' : undefined}
          decoding="async"
        />
      </div>
    </div>
  );
};
