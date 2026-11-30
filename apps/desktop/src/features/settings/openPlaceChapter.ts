import type { RailPlaceId } from '../../shared/navigation/destinations';
import { PLACE_CHAPTERS } from './components/GuideStudio/placeChapters';
import { openGuideChapter } from './openGuideChapter';

type Params = {
  readonly place: RailPlaceId;
};

const placeChapterIdOf = ({ place }: Params): string => {
  const chapter = PLACE_CHAPTERS.find((entry) => entry.place === place);
  if (chapter === undefined) {
    throw new Error(`the place ${place} has no guide chapter`);
  }
  return chapter.id;
};

export const openPlaceChapter = ({ place }: Params): void => {
  openGuideChapter({ id: placeChapterIdOf({ place }) });
};
