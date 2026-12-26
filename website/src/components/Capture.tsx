import './Capture.css';
import type { CSSProperties } from 'react';
import type { CaptureImage } from '../lib/CaptureImage';
import { captureSources } from '../lib/captureSources';

type Props = {
  readonly capture: CaptureImage;
  readonly isStill?: boolean;
  readonly isNeeded?: boolean;
  readonly maxPx?: number;
};

const PHONE_TYPES = ['avif', 'webp'] as const;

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

export const Capture = ({ capture, isStill = false, isNeeded = false, maxPx }: Props) => {
  const { crop, phone } = capture;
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
    <div className="capture" style={frameStyle} data-reveal={isStill ? undefined : ''}>
      <div className="captureShot" style={style} data-phone={phone === undefined ? undefined : ''}>
        <picture>
          {phone === undefined
            ? null
            : PHONE_TYPES.map((type) => (
                <source
                  key={type}
                  media="(max-width: 759px)"
                  type={`image/${type}`}
                  srcSet={`/home/cap-${phone.name}-${phone.width}.${type}`}
                  width={phone.width}
                  height={phone.height}
                />
              ))}
          <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} />
          <img
            src={src}
            width={capture.width}
            height={capture.height}
            alt={capture.alt}
            loading={isNeeded ? 'eager' : 'lazy'}
            decoding="async"
          />
        </picture>
      </div>
    </div>
  );
};
