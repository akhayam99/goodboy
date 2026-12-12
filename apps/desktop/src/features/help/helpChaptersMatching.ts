import { GUIDE_CHAPTERS } from '../settings/components/GuideStudio/guideChapters';
import { searchChapters } from '../settings/components/GuideStudio/searchChapters';

type Params = {
  readonly query: string;
};

export type HelpChapterHit = {
  readonly id: string;
  readonly title: string;
};

export const helpChaptersMatching = ({ query }: Params): ReadonlyArray<HelpChapterHit> => {
  const seen = new Set<string>();
  return searchChapters({ chapters: GUIDE_CHAPTERS, query }).flatMap((hit) => {
    if (seen.has(hit.chapterId)) {
      return [];
    }
    seen.add(hit.chapterId);
    return [{ id: hit.chapterId, title: hit.chapterTitle }];
  });
};
