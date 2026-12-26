import './Landscape.css';
import type { DayTime } from '../pictures/DayTime';
import { pictureSet } from '../pictures/pictureSet';
import { pictureUrl } from '../pictures/pictureUrl';

const PHONE_QUERY = '(max-width: 759px)';
const PHONE_WIDTH = 860;
const WIDTHS = [1440, 2400] as const;

const ALTS = {
  dawn: 'Mountains at sunrise',
  morn: 'Mountains in the morning',
  noon: 'Mountains at noon',
  gold: 'Mountains in the late afternoon',
  dusk: 'Mountains at sunset',
  night: 'Mountains at night',
} as const satisfies Record<DayTime, string>;

type Props = {
  readonly time: DayTime;
  readonly kind?: 'hero' | 'card' | 'band';
  readonly isPriority?: boolean;
};

export const Landscape = ({ time, kind = 'card', isPriority = false }: Props) => {
  const name = kind === 'hero' ? 'hero-dawn' : time;

  return (
    <picture className="land" data-kind={kind} data-time={time} aria-hidden="true">
      <source
        media={PHONE_QUERY}
        srcSet={pictureUrl({ name: `${name}-phone`, width: PHONE_WIDTH })}
      />
      <img
        src={pictureUrl({ name, width: WIDTHS[0] })}
        srcSet={pictureSet({ name, widths: WIDTHS })}
        sizes="100vw"
        width={2400}
        height={kind === 'hero' ? 1900 : 1440}
        alt={ALTS[time]}
        loading={isPriority ? 'eager' : 'lazy'}
        decoding={isPriority ? 'sync' : 'async'}
        fetchPriority={isPriority ? 'high' : 'auto'}
      />
    </picture>
  );
};
