import type { GuideChapter } from '../../settings/guide/guideChapters';
import type { GuideSection } from './guideSection';

type Params = {
  readonly chapter: GuideChapter;
};

export const chapterSectionsOf = ({ chapter }: Params): ReadonlyArray<GuideSection> => [
  {
    source: 'guide',
    chapterId: chapter.id,
    page: chapter.title,
    heading: chapter.title,
    text: chapter.lead,
  },
  ...chapter.points.map((point) => ({
    source: 'guide' as const,
    chapterId: chapter.id,
    page: chapter.title,
    heading: point.term,
    text: point.desc,
  })),
];
