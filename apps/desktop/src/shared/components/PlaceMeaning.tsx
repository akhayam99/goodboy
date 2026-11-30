import { ChevronRight } from '@goodboy/ui/icons';
import { FOCUS_RING, ICON_SIZE, cn } from '@goodboy/ui';
import type { RailPlaceId } from '../navigation/destinations';
import { placeMeaning } from '../navigation/placeMeaning';

type GuideParams = {
  readonly place: RailPlaceId;
};

type Props = GuideParams & {
  readonly onOpenGuide: (params: GuideParams) => void;
};

export const PlaceMeaning = ({ place, onOpenGuide }: Props) => (
  <p
    data-place-meaning={place}
    className="flex min-w-0 flex-wrap items-center gap-x-2 text-meta text-muted-foreground"
  >
    <span className="min-w-0">{placeMeaning({ id: place })}</span>
    <button
      type="button"
      onClick={() => onOpenGuide({ place })}
      className={cn(
        'flex items-center gap-1 rounded-sm text-meta text-muted-foreground underline decoration-border-soft underline-offset-3 hover:text-foreground hover:decoration-foreground',
        FOCUS_RING,
      )}
    >
      Read the guide
      <ChevronRight size={ICON_SIZE.row} aria-hidden />
    </button>
  </p>
);
