import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { openReviewComment } from './openReviewComment';
import { WAITS_FOR_DECISION } from './laneCopy';
import type { CommentTarget } from './components/CommentResult/CommentResultChange';

type Props = {
  readonly sessionId: SessionId;
  readonly threadId: string;
  readonly onGoToComment?: ((target: CommentTarget) => void) | undefined;
};

export const FixBeforeLine = ({ sessionId, threadId, onGoToComment }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const show = (): void => {
    if (onGoToComment !== undefined) {
      onGoToComment({ threadId });
      return;
    }
    openReviewComment({ navigate, sessionId, threadId });
  };
  return (
    <p
      role="status"
      className="flex min-w-0 flex-wrap items-center gap-x-tight text-ui text-muted-foreground"
    >
      {WAITS_FOR_DECISION}
      <Button size="xs" variant="quiet" onClick={show}>
        Show that fix
      </Button>
    </p>
  );
};
