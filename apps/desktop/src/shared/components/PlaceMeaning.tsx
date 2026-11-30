import { ChevronRight } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { RailPlaceId } from '../navigation/destinations';
import { placeMeaning } from '../navigation/placeMeaning';

type GuideParams = {
  readonly place: RailPlaceId;
};

type Props = GuideParams & {
  readonly onOpenGuide: (params: GuideParams) => void;
};

export const PlaceMeaning = ({ place, onOpenGuide }: Props) => (
  <div
    data-place-meaning={place}
    className="flex min-w-0 flex-wrap items-center gap-x-2 text-meta text-muted-foreground"
  >
    <span className="min-w-0">{placeMeaning({ id: place })}</span>
    <Button variant="quiet" size="xs" onClick={() => onOpenGuide({ place })}>
      Read the guide
      <ChevronRight size={ICON_SIZE.row} aria-hidden />
    </Button>
  </div>
);
