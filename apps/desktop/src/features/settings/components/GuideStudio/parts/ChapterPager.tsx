import { FOCUS_RING, cn } from '@goodboy/ui';
import type { GuideChapter } from '../../../guide/guideChapters';

type Props = {
  readonly previous: GuideChapter | null;
  readonly next: GuideChapter | null;
  readonly onGo: (id: string) => void;
};

const LINK = cn(
  'min-w-0 max-w-full truncate rounded-sm text-ui text-muted-foreground motion-safe:transition-colors hover:text-foreground',
  FOCUS_RING,
);

export const ChapterPager = ({ previous, next, onGo }: Props) => (
  <nav aria-label="More chapters" className="flex items-center justify-between gap-default">
    {previous === null ? (
      <span />
    ) : (
      <button
        type="button"
        onClick={() => onGo(previous.id)}
        aria-label={`Previous chapter, ${previous.title}`}
        className={cn(LINK, 'text-left')}
      >
        Previous: {previous.title}
      </button>
    )}
    {next === null ? (
      <span />
    ) : (
      <button
        type="button"
        onClick={() => onGo(next.id)}
        aria-label={`Next chapter, ${next.title}`}
        className={cn(LINK, 'text-right')}
      >
        Next: {next.title}
      </button>
    )}
  </nav>
);
