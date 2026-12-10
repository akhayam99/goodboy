import { cn } from '../../cn';
import { PanelBottom, PanelLeft, PanelRight } from '../../icons';
import type { PaneSide } from '../../pane/paneTree';

type Props = {
  readonly place: PaneSide;
};

const GLYPH_OF = {
  left: PanelLeft,
  right: PanelRight,
  top: PanelBottom,
  bottom: PanelBottom,
} as const satisfies Record<PaneSide, typeof PanelLeft>;

const PLACE_NAMES = {
  left: 'On the left',
  right: 'On the right',
  top: 'Above',
  bottom: 'Below',
} as const satisfies Record<PaneSide, string>;

export const PinnedPlaceGlyph = ({ place }: Props) => {
  const Glyph = GLYPH_OF[place];
  return (
    <span
      data-pinned-place={place}
      role="img"
      aria-label={PLACE_NAMES[place]}
      className="flex shrink-0 text-faint-foreground"
    >
      <Glyph className={cn('size-3.5', place === 'top' && 'rotate-180')} aria-hidden="true" />
    </span>
  );
};
