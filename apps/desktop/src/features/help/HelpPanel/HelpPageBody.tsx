import type { ColumnPlace } from '../../../shared/navigation/columnPlace';
import { GUIDE_PAGES, type GuidePageId } from '../../../shared/navigation/guidePages';
import { resolveGuideChapter } from '../../settings/components/GuideStudio/resolveGuideChapter';
import { pageKeysOf } from '../pageKeysOf';
import { HelpChapterRow } from './HelpChapterRow';
import { HelpKeys } from './HelpKeys';
import { HelpSection } from './HelpSection';

const NEXT_COUNT = 3;

type Props = {
  readonly place: ColumnPlace;
  readonly page: GuidePageId | null;
};

export const HelpPageBody = ({ place, page }: Props) => {
  const keys = pageKeysOf({ place });
  const chapter = page === null ? null : resolveGuideChapter({ id: GUIDE_PAGES[page].chapterId });
  return (
    <>
      {chapter === null ? null : <p className="text-body text-foreground">{chapter.lead}</p>}
      {keys.length === 0 ? null : <HelpKeys ids={keys} />}
      {chapter === null || chapter.points.length === 0 ? null : (
        <HelpSection title="Read next">
          {chapter.points.slice(0, NEXT_COUNT).map((point) => (
            <HelpChapterRow key={point.term} id={chapter.id} title={point.term} />
          ))}
        </HelpSection>
      )}
    </>
  );
};
