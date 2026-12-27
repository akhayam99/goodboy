import { ArrowDown } from '@goodboy/ui/icons';
import {
  FLOATING_SURFACE,
  ICON_SIZE,
  StatusDot,
  cn,
  FOCUS_RING,
  appScrollIntoView,
} from '@goodboy/ui';
import type { OpenQuestionId } from '@goodboy/types';
import { releaseFollowAt } from '../../../releaseFollowAt';

type Props = {
  readonly count: number;
  readonly questionId: OpenQuestionId;
};

const waitingLabel = ({ count }: { readonly count: number }): string =>
  count === 1 ? '1 question waiting' : `${count} questions waiting`;

export const QuestionWaitingPill = ({ count, questionId }: Props) => {
  const jump = () => {
    const anchor = document.querySelector(`[data-oq-anchor="${questionId}"]`);
    releaseFollowAt({ element: anchor });
    appScrollIntoView({ element: anchor, behavior: 'smooth', block: 'center' });
    const door =
      anchor?.querySelector<HTMLElement>('[data-answer]') ??
      anchor?.querySelector<HTMLElement>('textarea, button');
    door?.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      onClick={jump}
      className={cn(
        FLOATING_SURFACE,
        'pointer-events-auto absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border-border-soft px-3 py-1 text-meta text-foreground motion-safe:transition-colors hover:bg-hover',
        FOCUS_RING,
      )}
    >
      <StatusDot tone="warning" size="sm" />
      <span>{waitingLabel({ count })}</span>
      <ArrowDown size={ICON_SIZE.row} aria-hidden className="text-muted-foreground" />
    </button>
  );
};
