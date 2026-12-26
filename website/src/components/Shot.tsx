import './Shot.css';
import type { CSSProperties } from 'react';
import { SHOTS, type ShotData, type ShotId } from '../pictures/SHOTS';
import { pictureSet } from '../pictures/pictureSet';
import { pictureUrl } from '../pictures/pictureUrl';

const PHONE_QUERY = '(max-width: 759px)';
const PHONE_WIDTH = 800;
const HERO_WIDTHS = [1440, 2560] as const;
const WIDE_WIDTHS = [1120, 2080] as const;

type RatioStyle = CSSProperties & {
  readonly '--ratio': number;
  readonly '--phone-ratio': number;
};

type Props = {
  readonly id: ShotId;
  readonly sizes: string;
  readonly isPhoneSize?: boolean;
  readonly isPriority?: boolean;
};

export const Shot = ({ id, sizes, isPhoneSize = false, isPriority = false }: Props) => {
  const shot: ShotData = SHOTS[id];
  const small = shot.isPhoneOnly === true ? shot : shot.phone;
  const isSmall = small !== undefined && (isPhoneSize || shot.isPhoneOnly === true);
  const size = isSmall ? small : shot;
  const widths = id === 'hero' ? HERO_WIDTHS : WIDE_WIDTHS;
  const phone = small ?? shot;
  const style: RatioStyle = {
    '--ratio': size.width / size.height,
    '--phone-ratio': phone.width / phone.height,
  };

  return (
    <picture className="shot" style={style}>
      {isSmall || small === undefined ? null : (
        <source
          media={PHONE_QUERY}
          srcSet={pictureUrl({ name: `${id}-phone`, width: PHONE_WIDTH })}
          width={small.width}
          height={small.height}
        />
      )}
      <img
        src={pictureUrl({
          name: isSmall ? `${id}-phone` : id,
          width: isSmall ? PHONE_WIDTH : widths[0],
        })}
        srcSet={isSmall ? undefined : pictureSet({ name: id, widths })}
        sizes={isSmall ? undefined : sizes}
        width={size.width}
        height={size.height}
        alt={shot.alt}
        loading={isPriority ? 'eager' : 'lazy'}
        decoding={isPriority ? 'sync' : 'async'}
        fetchPriority={isPriority ? 'high' : 'auto'}
      />
    </picture>
  );
};
