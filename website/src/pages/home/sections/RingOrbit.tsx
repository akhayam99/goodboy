import type { CSSProperties } from 'react';
import { BrandMark } from '../../../components/BrandIcons';
import type { RingItem } from './RingItem';

type Props = {
  readonly items: readonly RingItem[];
  readonly isInner: boolean;
};

type AngleStyle = CSSProperties & {
  readonly '--a': string;
  readonly '--i': number;
};

type GapStyle = CSSProperties & {
  readonly '--step': string;
  readonly '--from': string;
};

const FULL_TURN = 360;
const TOP = -90;

export const RingOrbit = ({ items, isInner }: Props) => {
  const step = FULL_TURN / items.length;
  const start = isInner ? TOP + step / 2 : TOP;
  const gaps: GapStyle = { '--step': `${step}deg`, '--from': `${start - TOP}deg` };

  return (
    <div className={isInner ? 'ring ringIn' : 'ring ringOut'} style={gaps}>
      {items.map((item, index) => {
        const style: AngleStyle = { '--a': `${start + index * step}deg`, '--i': index };
        return (
          <span key={item.brand} className="orb" style={style}>
            <span className="orbKeep">
              <span
                className="orbTile"
                data-tone={item.brand}
                title={item.name}
                role="img"
                aria-label={item.name}
              >
                <BrandMark brand={item.brand} size={19} />
              </span>
            </span>
          </span>
        );
      })}
    </div>
  );
};
