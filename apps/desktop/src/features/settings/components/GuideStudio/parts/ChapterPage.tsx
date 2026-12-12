import { PANE_RHYTHM, PaneShell, cn } from '@goodboy/ui';
import type { GuideChapter } from '../../../guide/guideChapters';
import type { GuideTarget } from '../../../guide/guideTarget';
import { ChapterExtra } from './ChapterExtra';
import { ChapterLinks } from './ChapterLinks';
import { ChapterPager } from './ChapterPager';
import { GuidePoint } from './GuidePoint';

export type GuideFlash = {
  readonly term: string;
  readonly nonce: number;
};

type Props = {
  readonly chapter: GuideChapter;
  readonly previous: GuideChapter | null;
  readonly next: GuideChapter | null;
  readonly flash: GuideFlash | null;
  readonly onOpen: (target: GuideTarget) => void;
  readonly onGo: (id: string) => void;
};

export const ChapterPage = ({ chapter, previous, next, flash, onOpen, onGo }: Props) => (
  <PaneShell page="guideChapter" title={chapter.title}>
    <section aria-label={chapter.title} className="flex flex-col gap-section">
      <p className={cn('text-prose text-foreground', PANE_RHYTHM.prose)}>{chapter.lead}</p>
      {chapter.points.length > 0 ? (
        <div data-guide-points="" className="flex flex-col gap-default">
          {chapter.points.map((point) => (
            <GuidePoint
              key={point.term}
              term={point.term}
              desc={point.desc}
              flashNonce={flash !== null && flash.term === point.term ? flash.nonce : null}
            />
          ))}
        </div>
      ) : null}
      <ChapterExtra extra={chapter.extra} />
      <ChapterLinks links={chapter.links} onOpen={onOpen} />
      <ChapterPager previous={previous} next={next} onGo={onGo} />
    </section>
  </PaneShell>
);
