import { GUIDE_CHAPTERS } from '../../settings/guide/guideChapters';
import { chapterSectionsOf } from './chapterSectionsOf';
import { FEATURE_CHAPTERS } from './featureChapters';
import { featureSectionsOf } from './featureSectionsOf';
import type { GuideSection } from './guideSection';

export type GuideIndex = {
  readonly sections: ReadonlyArray<GuideSection>;
  readonly titles: Readonly<Record<string, string>>;
};

const FEATURE_PAGES = import.meta.glob<string>('../../../../../../docs/features/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const EXTENSION = '.md';

export const GUIDE_INDEX: GuideIndex = {
  sections: [
    ...GUIDE_CHAPTERS.flatMap((chapter) => chapterSectionsOf({ chapter })),
    ...Object.entries(FEATURE_PAGES).flatMap(([path, source]) => {
      const area = path.slice(path.lastIndexOf('/') + 1, -EXTENSION.length);
      const chapterId = Object.hasOwn(FEATURE_CHAPTERS, area) ? FEATURE_CHAPTERS[area] : undefined;
      return chapterId === undefined ? [] : featureSectionsOf({ chapterId, source });
    }),
  ],
  titles: Object.fromEntries(GUIDE_CHAPTERS.map((chapter) => [chapter.id, chapter.title])),
};
